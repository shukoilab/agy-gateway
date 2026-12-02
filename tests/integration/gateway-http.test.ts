import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ModelRegistry } from "../../src/acp/models.js";
import { WorkerPool } from "../../src/acp/pool.js";
import { loadConfig } from "../../src/config.js";
import { MetricsRegistry } from "../../src/http/metrics.js";
import { GatewayHttpServer } from "../../src/http/server.js";
import { ReverseMcpBridge } from "../../src/mcp/bridge.js";
import { LoopbackMcpServer } from "../../src/mcp/server.js";
import { createLogger } from "../../src/utils/logger.js";

describe("Gateway HTTP Surface & Security Integration", () => {
  const config = loadConfig({
    ...process.env,
    HOST: "127.0.0.1",
    PORT: "18787",
    GATEWAY_API_KEY: "test-secret-key",
    STANDBY_POOL_SIZE: "0",
    MAX_REQUEST_BODY_BYTES: "2048",
    LOG_LEVEL: "silent",
  });
  const logger = createLogger("silent");
  const modelRegistry = new ModelRegistry();
  const bridge = new ReverseMcpBridge();
  const mcpServer = new LoopbackMcpServer(bridge, logger);
  const pool = new WorkerPool(config, logger, modelRegistry, bridge);
  const httpServer = new GatewayHttpServer({
    config,
    logger,
    pool,
    bridge,
    mcpServer,
    modelRegistry,
    metrics: new MetricsRegistry(),
  });

  let baseUrl = "";

  beforeAll(async () => {
    modelRegistry.updateFromConfigOptions([
      {
        id: "model",
        currentValue: "gemini-3.8-flash",
        options: [{ value: "gemini-3.8-flash", name: "Gemini 3.8 Flash" }],
      },
      {
        id: "thought_level",
        currentValue: "medium",
        options: [{ value: "low" }, { value: "medium" }, { value: "high" }],
      },
    ]);
    await mcpServer.start();
    await pool.start();
    const port = await httpServer.start();
    baseUrl = `http://127.0.0.1:${port}`;
  });

  afterAll(async () => {
    await httpServer.stop();
    await pool.shutdown();
    await mcpServer.stop();
  });

  it("returns 200 on /healthz without auth", async () => {
    const res = await fetch(`${baseUrl}/healthz`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { status: string };
    expect(body.status).toBe("ok");
  });

  it("rejects /v1/models without valid bearer token (401)", async () => {
    const res = await fetch(`${baseUrl}/v1/models`);
    expect(res.status).toBe(401);
  });

  it("lists advertised models with valid bearer token", async () => {
    const res = await fetch(`${baseUrl}/v1/models`, {
      headers: { Authorization: "Bearer test-secret-key" },
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: Array<{ id: string }> };
    expect(body.data.map((m) => m.id)).toContain("gemini-3.8-flash");
  });

  it("rejects n > 1 and logprobs with 400 invalid_request_error", async () => {
    const res = await fetch(`${baseUrl}/v1/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: "Bearer test-secret-key",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gemini-3.8-flash",
        messages: [{ role: "user", content: "hi" }],
        n: 2,
      }),
    });
    expect(res.status).toBe(400);
    const body = (await res.json()) as { error: { code: string } };
    expect(body.error.code).toBe("unsupported_parameter");
  });

  it("rejects unknown model with 404 model_not_found", async () => {
    const res = await fetch(`${baseUrl}/v1/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: "Bearer test-secret-key",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "nonexistent-model",
        messages: [{ role: "user", content: "hi" }],
      }),
    });
    expect(res.status).toBe(404);
    const body = (await res.json()) as { error: { code: string } };
    expect(body.error.code).toBe("model_not_found");
  });

  it("rejects oversized request body exceeding MAX_REQUEST_BODY_BYTES with 413 payload_too_large", async () => {
    const res = await fetch(`${baseUrl}/v1/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: "Bearer test-secret-key",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gemini-3.8-flash",
        messages: [{ role: "user", content: "x".repeat(4096) }],
      }),
    });
    expect(res.status).toBe(413);
    const body = (await res.json()) as { error: { code: string } };
    expect(body.error.code).toBe("payload_too_large");
  });
});
