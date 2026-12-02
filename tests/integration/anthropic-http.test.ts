import { resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ModelRegistry } from "../../src/acp/models.js";
import { WorkerPool } from "../../src/acp/pool.js";
import { loadConfig } from "../../src/config.js";
import { MetricsRegistry } from "../../src/http/metrics.js";
import { GatewayHttpServer } from "../../src/http/server.js";
import { ReverseMcpBridge } from "../../src/mcp/bridge.js";
import { LoopbackMcpServer } from "../../src/mcp/server.js";
import { createLogger } from "../../src/utils/logger.js";

describe("Anthropic Messages API Integration (fake-agy)", () => {
  const fakeAgyPath = resolve(process.cwd(), "tests/integration/fake-agy.ts");
  const tsxBin = resolve(process.cwd(), "node_modules/.bin/tsx");

  const config = loadConfig({
    ...process.env,
    HOST: "127.0.0.1",
    PORT: "18790",
    GATEWAY_API_KEY: "anth-test-key",
    AGY_BIN_PATH: tsxBin,
    AGY_BIN_ARGS: fakeAgyPath,
    STANDBY_POOL_SIZE: "1",
    MAX_TOTAL_WORKERS: "4",
    TOOL_BATCH_WINDOW_MS: "0",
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
    await mcpServer.start();
    await pool.start();
    const port = await httpServer.start();
    baseUrl = `http://127.0.0.1:${port}`;
    for (let i = 0; i < 30; i++) {
      if (modelRegistry.listModels().length > 0) break;
      await new Promise((r) => setTimeout(r, 100));
    }
  });

  afterAll(async () => {
    await httpServer.stop();
    await pool.shutdown();
    await mcpServer.stop();
  });

  it("serves Anthropic /v1/models and /v1/models/:id when anthropic-version is present", async () => {
    const res = await fetch(`${baseUrl}/v1/models`, {
      headers: { "x-api-key": "anth-test-key", "anthropic-version": "2023-06-01" },
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      data: Array<{ type: string; id: string }>;
      has_more: boolean;
      first_id: string | null;
    };
    expect(body.has_more).toBe(false);
    expect(body.data[0]?.type).toBe("model");
    expect(body.first_id).toBe(body.data[0]?.id ?? null);

    const single = await fetch(`${baseUrl}/v1/models/gemini-4-hydrogen`, {
      headers: { "x-api-key": "anth-test-key", "anthropic-version": "2023-06-01" },
    });
    expect(single.status).toBe(200);
    const singleBody = (await single.json()) as { type: string; id: string };
    expect(singleBody.type).toBe("model");
    expect(singleBody.id).toBe("gemini-4-hydrogen");
  });

  it("handles non-streaming and streaming POST /v1/messages with exact SSE event sequence", async () => {
    const nonStream = await fetch(`${baseUrl}/v1/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": "anth-test-key",
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "gemini-4-hydrogen",
        max_tokens: 64,
        messages: [{ role: "user", content: "Hello" }],
      }),
    });
    expect(nonStream.status).toBe(200);
    const nsBody = (await nonStream.json()) as {
      id: string;
      type: string;
      role: string;
      stop_reason: string;
      content: Array<{ type: string; text?: string }>;
      usage: { input_tokens: number; output_tokens: number };
    };
    expect(nsBody.id.startsWith("msg_")).toBe(true);
    expect(nsBody.type).toBe("message");
    expect(nsBody.role).toBe("assistant");
    expect(nsBody.stop_reason).toBe("end_turn");
    expect(nsBody.content[0]?.type).toBe("text");

    const streamRes = await fetch(`${baseUrl}/v1/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": "anth-test-key",
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "gemini-4-hydrogen",
        max_tokens: 64,
        stream: true,
        messages: [{ role: "user", content: "Hello stream" }],
      }),
    });
    expect(streamRes.status).toBe(200);
    const sseText = await streamRes.text();
    const events = sseText
      .split("\n")
      .filter((l) => l.startsWith("event: "))
      .map((l) => l.slice(7).trim());

    expect(events[0]).toBe("message_start");
    expect(events).toContain("content_block_start");
    expect(events).toContain("content_block_delta");
    expect(events).toContain("content_block_stop");
    expect(events).toContain("message_delta");
    expect(events[events.length - 1]).toBe("message_stop");
  });
});
