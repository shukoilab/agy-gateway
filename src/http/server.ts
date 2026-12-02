import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { Logger } from "pino";
import type { ModelRegistry } from "../acp/models.js";
import { PoolOverloadedError, type WorkerPool } from "../acp/pool.js";
import { PromptTimeoutError, UpstreamRateLimitError } from "../acp/worker.js";
import { RequestValidationError } from "../canonical/normalize.js";
import type { GatewayConfig } from "../config.js";
import type { ReverseMcpBridge } from "../mcp/bridge.js";
import type { LoopbackMcpServer } from "../mcp/server.js";
import { constantTimeEquals } from "../utils/crypto.js";
import { SsrfBlockedError } from "../utils/ssrf.js";
import type { MetricsRegistry } from "./metrics.js";
import { handleAnthropicMessages } from "./routes/anthropic.js";
import { handleChatCompletions } from "./routes/completions.js";
import { handleHealth } from "./routes/health.js";
import {
  handleGetAnthropicModel,
  handleGetModel,
  handleListAnthropicModels,
  handleListModels,
} from "./routes/models.js";

/**
 * @purpose OpenAI-compatible HTTP/SSE server using native `node:http`.
 * @rationale Provides direct control over socket close events for AbortController propagation, constant-time bearer auth, and OpenAI error envelopes.
 * @invariants Never leaks stack traces or secrets in HTTP error responses.
 */

export interface HttpServerDeps {
  config: GatewayConfig;
  logger: Logger;
  pool: WorkerPool;
  bridge: ReverseMcpBridge;
  mcpServer: LoopbackMcpServer;
  modelRegistry: ModelRegistry;
  metrics: MetricsRegistry;
}

function sendOpenAIError(
  res: ServerResponse,
  statusCode: number,
  message: string,
  type: string,
  code: string,
  param: string | null = null,
): void {
  if (res.headersSent || res.writableEnded || res.destroyed) return;
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (statusCode === 413) {
    headers.Connection = "close";
  }
  res.writeHead(statusCode, headers);
  res.end(
    JSON.stringify({
      error: {
        message,
        type,
        param,
        code,
      },
    }),
  );
}

function readBody(req: IncomingMessage, maxBytes: number): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    let settled = false;

    const fail = (err: Error) => {
      if (settled) return;
      settled = true;
      reject(err);
    };

    req.on("data", (chunk: Buffer) => {
      if (settled) return;
      totalBytes += chunk.length;
      if (totalBytes > maxBytes) {
        req.pause();
        fail(
          new RequestValidationError(
            `Request body exceeds ${maxBytes} bytes limit`,
            413,
            "payload_too_large",
          ),
        );
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (settled) return;
      settled = true;
      try {
        const raw = Buffer.concat(chunks).toString("utf8");
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new RequestValidationError("Invalid JSON request body", 400, "invalid_request"));
      }
    });
    req.on("aborted", () => {
      fail(new RequestValidationError("Request aborted by client", 400, "invalid_request"));
    });
    req.on("error", fail);
  });
}

export class GatewayHttpServer {
  private readonly deps: HttpServerDeps;
  private server: Server | null = null;

  constructor(deps: HttpServerDeps) {
    this.deps = deps;
  }

  public async start(): Promise<number> {
    if (this.server) {
      const addr = this.server.address();
      return addr && typeof addr === "object" ? addr.port : this.deps.config.PORT;
    }

    const srv = createServer((req, res) => {
      void this.routeRequest(req, res);
    });
    this.server = srv;

    const port = await new Promise<number>((resolve, reject) => {
      srv.once("error", reject);
      srv.listen(this.deps.config.PORT, this.deps.config.HOST, () => {
        const addr = srv.address();
        resolve(addr && typeof addr === "object" ? addr.port : this.deps.config.PORT);
      });
    });

    this.deps.logger.info(
      { host: this.deps.config.HOST, port },
      "OpenAI Gateway HTTP server listening",
    );
    return port;
  }

  public async stop(): Promise<void> {
    if (!this.server) return;
    const srv = this.server;
    this.server = null;
    await new Promise<void>((resolve) => {
      srv.close(() => resolve());
    });
  }

  private async routeRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const urlPath = (req.url ?? "/").split("?")[0];
    const method = req.method ?? "GET";

    if (method === "GET" && urlPath === "/healthz") {
      handleHealth(res, this.deps.pool);
      return;
    }

    if (method === "GET" && urlPath === "/metrics") {
      if (!this.deps.config.EXPOSE_METRICS_ENDPOINT) {
        sendOpenAIError(
          res,
          404,
          "Unknown route: GET /metrics",
          "invalid_request_error",
          "not_found",
        );
        return;
      }
      const stats = this.deps.pool.getStats();
      const payload = {
        ...this.deps.metrics.snapshot(this.deps.pool.getSessionIndex().stats()),
        workers: stats,
      };
      if (res.headersSent || res.writableEnded || res.destroyed) return;
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(payload));
      return;
    }

    if (this.deps.config.GATEWAY_API_KEY) {
      const auth = req.headers.authorization ?? "";
      const bearerToken = auth.startsWith("Bearer ") ? auth.slice(7) : "";
      const xApiKey = typeof req.headers["x-api-key"] === "string" ? req.headers["x-api-key"] : "";
      const token = bearerToken || xApiKey;
      if (!token || !constantTimeEquals(token, this.deps.config.GATEWAY_API_KEY)) {
        sendOpenAIError(res, 401, "Invalid API key", "authentication_error", "invalid_api_key");
        return;
      }
    }

    const anthropicVersion =
      typeof req.headers["anthropic-version"] === "string"
        ? req.headers["anthropic-version"]
        : undefined;

    if (anthropicVersion !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(anthropicVersion)) {
      sendOpenAIError(
        res,
        400,
        `Invalid anthropic-version header: ${anthropicVersion}`,
        "invalid_request_error",
        "invalid_request",
      );
      return;
    }

    if (method === "GET" && urlPath === "/v1/models") {
      if (anthropicVersion !== undefined) {
        handleListAnthropicModels(res, this.deps.modelRegistry);
      } else {
        handleListModels(res, this.deps.modelRegistry);
      }
      return;
    }

    if (method === "GET" && urlPath.startsWith("/v1/models/")) {
      const modelId = decodeURIComponent(urlPath.slice("/v1/models/".length));
      if (anthropicVersion !== undefined) {
        handleGetAnthropicModel(
          res,
          this.deps.modelRegistry,
          modelId,
          this.deps.config.ANTHROPIC_MODEL_ALIASES,
        );
      } else {
        handleGetModel(
          res,
          this.deps.modelRegistry,
          modelId,
          this.deps.config.ANTHROPIC_MODEL_ALIASES,
        );
      }
      return;
    }

    if (method === "POST" && (urlPath === "/v1/chat/completions" || urlPath === "/v1/messages")) {
      const controller = new AbortController();
      const onClose = () => {
        if (!res.writableEnded) {
          controller.abort();
        }
      };
      res.on("close", onClose);

      try {
        const body = await readBody(req, this.deps.config.MAX_REQUEST_BODY_BYTES);
        if (urlPath === "/v1/messages") {
          await handleAnthropicMessages(body, res, controller.signal, this.deps);
        } else {
          await handleChatCompletions(body, res, controller.signal, this.deps);
        }
      } catch (err) {
        if (err instanceof RequestValidationError || err instanceof SsrfBlockedError) {
          sendOpenAIError(
            res,
            err.statusCode,
            err.message,
            "invalid_request_error",
            err.code,
            err instanceof RequestValidationError ? err.param : null,
          );
        } else if (err instanceof UpstreamRateLimitError) {
          sendOpenAIError(res, 429, err.message, "rate_limit_error", err.code);
        } else if (err instanceof PromptTimeoutError) {
          sendOpenAIError(res, 504, err.message, "server_error", err.code);
        } else if (err instanceof PoolOverloadedError) {
          res.setHeader("Retry-After", "5");
          sendOpenAIError(res, 503, err.message, "server_error", err.code);
        } else {
          this.deps.logger.error({ err }, "Unhandled error in /v1/chat/completions");
          sendOpenAIError(
            res,
            502,
            err instanceof Error ? err.message : "Upstream ACP error",
            "server_error",
            "upstream_error",
          );
        }
      } finally {
        res.off("close", onClose);
      }
      return;
    }

    sendOpenAIError(
      res,
      404,
      `Unknown route: ${method} ${urlPath}`,
      "invalid_request_error",
      "not_found",
    );
  }
}
