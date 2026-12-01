import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { Logger } from "pino";
import type { ReverseMcpBridge } from "./bridge.js";

/**
 * @purpose Loopback HTTP MCP Server bound strictly to 127.0.0.1 on an ephemeral OS port.
 * @rationale Implements Streamable HTTP JSON-RPC 2.0 (`initialize`, `notifications/initialized`, `tools/list`, `tools/call`) with direct control over request suspension and `server/discover` fallback.
 * @invariants Rejects non-empty `Origin` headers (403) and invalid worker secrets (401).
 */

const MAX_MCP_BODY_BYTES = 10 * 1024 * 1024;

interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}

function readJsonBody(req: IncomingMessage): Promise<JsonRpcRequest> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    req.on("data", (chunk: Buffer) => {
      totalBytes += chunk.byteLength;
      if (totalBytes > MAX_MCP_BODY_BYTES) {
        req.destroy(new Error("MCP body too large"));
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        const raw = Buffer.concat(chunks).toString("utf8");
        resolve(raw ? (JSON.parse(raw) as JsonRpcRequest) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on("error", reject);
  });
}

function sendJsonRpc(res: ServerResponse, id: string | number | null, result: unknown): void {
  if (res.writableEnded || res.destroyed) return;
  res.writeHead(200, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ jsonrpc: "2.0", id, result }));
}

function sendJsonRpcError(
  res: ServerResponse,
  id: string | number | null,
  code: number,
  message: string,
): void {
  if (res.writableEnded || res.destroyed) return;
  res.writeHead(200, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ jsonrpc: "2.0", id, error: { code, message } }));
}

export class LoopbackMcpServer {
  private readonly bridge: ReverseMcpBridge;
  private readonly logger: Logger;
  private server: Server | null = null;
  private port = 0;

  constructor(bridge: ReverseMcpBridge, logger: Logger) {
    this.bridge = bridge;
    this.logger = logger;
  }

  public async start(): Promise<number> {
    if (this.server) return this.port;

    const srv = createServer((req, res) => {
      void this.handleRequest(req, res);
    });
    this.server = srv;

    await new Promise<void>((resolve, reject) => {
      srv.once("error", reject);
      srv.listen(0, "127.0.0.1", () => {
        const addr = srv.address();
        if (addr && typeof addr === "object") {
          this.port = addr.port;
        }
        resolve();
      });
    });

    this.logger.info({ port: this.port }, "Loopback MCP server listening on 127.0.0.1");
    return this.port;
  }

  public getWorkerUrl(workerId: string, secret: string): string {
    return `http://127.0.0.1:${this.port}/mcp/${workerId}/${secret}`;
  }

  public async stop(): Promise<void> {
    if (!this.server) return;
    const srv = this.server;
    this.server = null;
    await new Promise<void>((resolve) => {
      srv.close(() => resolve());
    });
  }

  private async handleRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const origin = req.headers.origin;
    if (origin !== undefined && origin !== "") {
      res.writeHead(403, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Forbidden origin" }));
      return;
    }

    if (req.method !== "POST") {
      res.writeHead(405, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Method not allowed" }));
      return;
    }

    const urlPath = (req.url ?? "").split("?")[0];
    const match = /^\/mcp\/([^/]+)\/([^/]+)$/.exec(urlPath);
    if (!match) {
      res.writeHead(404, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Not found" }));
      return;
    }

    const [, workerId, secret] = match;
    if (!this.bridge.verifySecret(workerId, secret)) {
      res.writeHead(401, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Unauthorized" }));
      return;
    }

    let body: JsonRpcRequest;
    try {
      body = await readJsonBody(req);
    } catch {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Invalid JSON" }));
      return;
    }

    const id = body.id ?? null;
    const method = body.method ?? "";

    // Notifications (no id) must return 202 Accepted
    if (id === null || method.startsWith("notifications/")) {
      res.writeHead(202);
      res.end();
      return;
    }

    if (method === "initialize") {
      const requestedProto =
        typeof body.params?.protocolVersion === "string"
          ? body.params.protocolVersion
          : "2025-06-18";
      sendJsonRpc(res, id, {
        protocolVersion: requestedProto,
        capabilities: { tools: {} },
        serverInfo: { name: "agy-reverse-mcp-bridge", version: "1.0.0" },
      });
      return;
    }

    if (method === "tools/list") {
      sendJsonRpc(res, id, {
        tools: this.bridge.listTools(workerId),
      });
      return;
    }

    if (method === "tools/call") {
      const params = body.params ?? {};
      const toolName = typeof params.name === "string" ? params.name : "";
      const args =
        params.arguments && typeof params.arguments === "object"
          ? (params.arguments as Record<string, unknown>)
          : {};

      const onClose = () => {
        if (!res.writableEnded) {
          this.bridge.unregisterWorker(workerId, "MCP client disconnected during tools/call");
        }
      };
      res.once("close", onClose);

      try {
        const result = await this.bridge.suspendToolCall(workerId, toolName, args);
        sendJsonRpc(res, id, result);
      } catch (err) {
        sendJsonRpcError(
          res,
          id,
          -32000,
          err instanceof Error ? err.message : "Tool execution failed",
        );
      } finally {
        res.off("close", onClose);
      }
      return;
    }

    sendJsonRpcError(res, id, -32601, `Method not found: ${method}`);
  }
}
