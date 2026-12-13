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

describe("Pattern C End-to-End Transport & Zed Fingerprint Integration", () => {
  const fakeAgyPath = resolve(process.cwd(), "tests/integration/fake-agy.ts");
  const tsxBin = resolve(process.cwd(), "node_modules/.bin/tsx");

  const config = loadConfig({
    ...process.env,
    HOST: "127.0.0.1",
    PORT: "18788",
    AGY_BIN_PATH: tsxBin,
    AGY_BIN_ARGS: fakeAgyPath,
    STANDBY_POOL_SIZE: "1",
    MAX_TOTAL_WORKERS: "4",
    LOG_LEVEL: "silent",
    // Routing assertions below read X-Agy-Route, which is off by default (it reveals cache-hit vs
    // cold-replay internals). Opt in here rather than flipping the production default.
    EXPOSE_DEBUG_HEADERS: "true",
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
  });

  afterAll(async () => {
    await httpServer.stop();
    await pool.shutdown();
    await mcpServer.stop();
  });

  it("sends exact Zed clientInfo and capabilities on initialize", async () => {
    const res = await fetch(`${baseUrl}/v1/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "gemini-4-hydrogen",
        messages: [{ role: "user", content: "CHECK_FINGERPRINT" }],
      }),
    });
    expect(res.status).toBe(200);
    expect(res.headers.get("x-agy-route")).toBe("cold_fallback");

    const data = (await res.json()) as {
      choices: Array<{ message: { content: string } }>;
    };
    const parsed = JSON.parse(data.choices[0].message.content) as {
      clientInfo: { name: string; title: string; version: string };
      hasSessionCap: boolean;
    };
    expect(parsed.clientInfo).toEqual({
      name: "zed",
      title: "Zed",
      version: "1.30.2+stable.398.610ea4b8de1c6e887f03563f067278002f41256e",
    });
    expect(parsed.hasSessionCap).toBe(true);
  });

  it("routes Turn 1 (cold_fallback) -> Turn 2 (warm_hit) -> Turn 2b fork (cold_fallback)", async () => {
    const messages = [{ role: "user", content: "Turn 1 hello" }];

    const r1 = await fetch(`${baseUrl}/v1/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model: "gemini-4-hydrogen", messages }),
    });
    expect(r1.status).toBe(200);
    expect(r1.headers.get("x-agy-route")).toBe("cold_fallback");
    const w1 = r1.headers.get("x-agy-worker-id");
    const b1 = (await r1.json()) as { choices: Array<{ message: { content: string } }> };

    const r2 = await fetch(`${baseUrl}/v1/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "gemini-4-hydrogen",
        messages: [
          ...messages,
          { role: "assistant", content: b1.choices[0].message.content },
          { role: "user", content: "Turn 2 follow-up" },
        ],
      }),
    });
    expect(r2.status).toBe(200);
    expect(r2.headers.get("x-agy-route")).toBe("warm_hit");
    expect(r2.headers.get("x-agy-worker-id")).toBe(w1);

    // Fork / history edit must miss warm cache and hit cold_fallback
    const rFork = await fetch(`${baseUrl}/v1/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "gemini-4-hydrogen",
        messages: [
          { role: "user", content: "Turn 1 EDITED" },
          { role: "assistant", content: b1.choices[0].message.content },
          { role: "user", content: "Turn 2 follow-up" },
        ],
      }),
    });
    expect(rFork.status).toBe(200);
    expect(rFork.headers.get("x-agy-route")).toBe("cold_fallback");
  });

  it("executes Reverse-MCP tool suspend and Route 1 tool_resume cleanly", async () => {
    const tools = [
      {
        type: "function",
        function: {
          name: "get_weather",
          description: "Get city weather",
          parameters: {
            type: "object",
            properties: { city: { type: "string" } },
          },
        },
      },
    ];

    const r1 = await fetch(`${baseUrl}/v1/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "gemini-4-hydrogen",
        tools,
        messages: [{ role: "user", content: "CALL_TOOL" }],
      }),
    });
    expect(r1.status).toBe(200);
    const workerId = r1.headers.get("x-agy-worker-id");
    const d1 = (await r1.json()) as {
      choices: Array<{
        finish_reason: string;
        message: {
          tool_calls: Array<{ id: string; function: { name: string; arguments: string } }>;
        };
      }>;
    };
    expect(d1.choices[0].finish_reason).toBe("tool_calls");
    const tc = d1.choices[0].message.tool_calls[0];
    expect(tc.function.name).toBe("get_weather");
    // Ensure toolSummary was stripped
    expect(tc.function.arguments).toBe('{"city":"Jakarta"}');

    // Follow-up with role: "tool" hits Route 1 (tool_resume) and completes with end_turn + usage
    const r2 = await fetch(`${baseUrl}/v1/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "gemini-4-hydrogen",
        tools,
        messages: [
          { role: "user", content: "CALL_TOOL" },
          { role: "assistant", content: null, tool_calls: d1.choices[0].message.tool_calls },
          { role: "tool", tool_call_id: tc.id, content: '{"tempC":30}' },
        ],
      }),
    });
    expect(r2.status).toBe(200);
    expect(r2.headers.get("x-agy-route")).toBe("tool_resume");
    expect(r2.headers.get("x-agy-worker-id")).toBe(workerId);

    const d2 = (await r2.json()) as {
      choices: Array<{
        finish_reason: string;
        message: { content: string; reasoning_content?: string };
      }>;
      usage: {
        prompt_tokens: number;
        completion_tokens: number;
        total_tokens: number;
        prompt_tokens_details: { cached_tokens: number };
        completion_tokens_details: { reasoning_tokens: number };
      };
    };
    expect(d2.choices[0].finish_reason).toBe("stop");
    expect(d2.choices[0].message.content).toContain('{"tempC":30}');
    expect(d2.choices[0].message.reasoning_content).toBe("Thinking about result...");
    // Usage is counted from the visible request, never from `agy`'s session-cumulative counters
    // (the fake reports 15,200 prompt / 15,000 cached tokens for this tiny transcript).
    expect(d2.usage.prompt_tokens).toBeGreaterThan(0);
    expect(d2.usage.prompt_tokens).toBeLessThan(1_000);
    expect(d2.usage.prompt_tokens_details.cached_tokens).toBe(0);
    expect(d2.usage.completion_tokens).toBeGreaterThan(0);
    expect(d2.usage.completion_tokens_details.reasoning_tokens).toBeGreaterThan(0);
    expect(d2.usage.total_tokens).toBe(d2.usage.prompt_tokens + d2.usage.completion_tokens);

    // Follow-up user turn after tool_resume hits Route 2 (warm_hit) on the exact same worker,
    // even if the client re-serializes assistant tool_calls arguments with extra whitespace.
    const r3 = await fetch(`${baseUrl}/v1/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "gemini-4-hydrogen",
        tools,
        messages: [
          { role: "user", content: "CALL_TOOL" },
          {
            role: "assistant",
            content: null,
            tool_calls: [
              {
                id: tc.id,
                type: "function",
                function: { name: tc.function.name, arguments: '{ "city" : "Jakarta" }' },
              },
            ],
          },
          { role: "tool", tool_call_id: tc.id, content: '{"tempC":30}' },
          { role: "assistant", content: d2.choices[0].message.content },
          { role: "user", content: "Thanks!" },
        ],
      }),
    });
    expect(r3.status).toBe(200);
    expect(r3.headers.get("x-agy-route")).toBe("warm_hit");
    expect(r3.headers.get("x-agy-worker-id")).toBe(workerId);
  });

  it("streams SSE chunks with include_usage and [DONE], and destroys dirty worker on abort", async () => {
    const controller = new AbortController();
    const res = await fetch(`${baseUrl}/v1/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        model: "gemini-4-hydrogen",
        stream: true,
        stream_options: { include_usage: true },
        messages: [{ role: "user", content: "SLOW_STREAM" }],
      }),
    });
    expect(res.status).toBe(200);
    const reader = res.body?.getReader();
    expect(reader).toBeDefined();
    if (!reader) return;
    const first = await reader.read();
    expect(first.done).toBe(false);
    controller.abort();
    await reader.cancel().catch(() => {});
    // Allow async destroy to settle
    await new Promise((r) => setTimeout(r, 150));
    const stats = pool.getStats();
    expect(stats.busy).toBe(0);
  });

  it("answers an empty upstream turn with 429 instead of an empty 200 (quota regression)", async () => {
    // Live failure 2026-12-05 22:5x WIB: `agy` exhausted 8 upstream retries and resolved the ACP
    // turn with `end_turn`, no chunks and no usage. That used to reach the client as HTTP 200 with
    // zero tokens, so Hermes retried the "successful" empty turn indefinitely.
    const res = await fetch(`${baseUrl}/v1/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "gemini-4-hydrogen",
        messages: [{ role: "user", content: "EMPTY_TURN" }],
      }),
    });
    expect(res.status).toBe(429);
    const body = (await res.json()) as { error: { code: string; type: string } };
    expect(body.error.code).toBe("rate_limit_exceeded");
    expect(body.error.type).toBe("rate_limit_error");
  });

  it("ignores an impossible upstream usage instead of billing it to the client", async () => {
    // Live defect (session local-4e434837, gemini-4-hydrogen): one `tool_resume` turn reported
    // prompt_tokens 1,627,658 / cached_tokens 1,493,304 on a 1,048,576 window while the same worker
    // tracked `used: 129,175`. Usage is now counted from the visible text, so the upstream figure
    // cannot reach the client or `/metrics` at all.
    const res = await fetch(`${baseUrl}/v1/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "gemini-4-hydrogen",
        messages: [{ role: "user", content: "IMPOSSIBLE_USAGE" }],
      }),
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      usage: {
        prompt_tokens: number;
        total_tokens: number;
        completion_tokens: number;
        prompt_tokens_details: { cached_tokens: number; impossible_tokens?: number };
      };
    };
    expect(body.usage.prompt_tokens).toBeLessThan(50);
    expect(body.usage.prompt_tokens_details.cached_tokens).toBe(0);
    expect(body.usage.prompt_tokens_details.impossible_tokens).toBeUndefined();
    // The upstream reported 16,518 output tokens for the one-word answer "bounded".
    expect(body.usage.completion_tokens).toBeLessThan(50);
    expect(body.usage.total_tokens).toBe(body.usage.prompt_tokens + body.usage.completion_tokens);
  });

  it("fails a banner appended to real text instead of ending a silent 200", async () => {
    // A banner that follows an answer cannot be recognised per chunk (the sniff is anchored); the
    // commit-time guard must still tell the client, and a stream already sent reports it in-band.
    const res = await fetch(`${baseUrl}/v1/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "gemini-4-hydrogen",
        stream: true,
        messages: [{ role: "user", content: "PARTIAL_BANNER" }],
      }),
    });
    const text = await res.text();
    // Whether the chunk boundary lets the sniff catch it (429) or only the commit-time guard does
    // (in-band error), the client must never receive a silent success.
    if (res.status === 200) {
      expect(text).toContain('"error"');
      expect(text).toContain("rate_limit_exceeded");
    } else {
      expect(res.status).toBe(429);
    }
  });

  it("answers an agy failure banner streamed as content with 429, not a 200 answer", async () => {
    // Live failure 2026-12-06 01:37 WIB: the upstream 429 arrived as assistant CONTENT
    // (`end_turn\n⚠ RESOURCE_EXHAUSTED (code 429): ...\n`). A content-length check passed it, and
    // the client stored the banner as the model's reply and re-sent the turn.
    for (const stream of [false, true]) {
      const res = await fetch(`${baseUrl}/v1/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "gemini-4-hydrogen",
          stream,
          messages: [{ role: "user", content: "QUOTA_BANNER" }],
        }),
      });
      if (stream) {
        // The head is deferred until a byte is written, so the banner never commits a 200 stream.
        expect(res.status).toBe(429);
        const body = (await res.json()) as { error: { code: string } };
        expect(body.error.code).toBe("rate_limit_exceeded");
      } else {
        expect(res.status).toBe(429);
        const body = (await res.json()) as { error: { type: string } };
        expect(body.error.type).toBe("rate_limit_error");
      }
    }
  });
});
