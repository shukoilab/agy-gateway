import { createInterface } from "node:readline";

/**
 * @purpose Deterministic mock ACP v1 stdio agent reproducing `docs/zed_agy_acp.md` wire behavior for integration testing.
 * @rationale Exercises real `AgyWorker` stdio JSON-RPC framing, Zed fingerprint verification, LoopbackMcpServer (`server/discover` fallback + `initialize` + `tools/list` + `tools/call`), and `session/cancel` without consuming live LLM quota.
 */

interface RpcMsg {
  jsonrpc: string;
  id?: string | number;
  method?: string;
  params?: Record<string, unknown>;
}

function send(obj: unknown): void {
  process.stdout.write(`${JSON.stringify(obj)}\n`);
}

let sessionCounter = 0;
let mcpUrl: string | null = null;
let capturedClientInfo: unknown = null;
let capturedCapabilities: unknown = null;
let cancelled = false;

async function callMcp(method: string, id: number | null, params?: Record<string, unknown>) {
  if (!mcpUrl) throw new Error("No MCP URL configured");
  const res = await fetch(mcpUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      "Mcp-Protocol-Version": "2026-07-28",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      ...(id !== null ? { id } : {}),
      method,
      params,
    }),
  });
  if (res.status === 202) return null;
  return (await res.json()) as { result?: unknown; error?: { code: number; message: string } };
}

const rl = createInterface({ input: process.stdin });

rl.on("line", (line) => {
  if (!line.trim()) return;
  const msg = JSON.parse(line) as RpcMsg;
  const { id, method, params } = msg;

  if (method === "initialize") {
    capturedClientInfo = params?.clientInfo ?? null;
    capturedCapabilities = params?.clientCapabilities ?? null;
    const delay = Number(process.env.FAKE_AGY_INIT_DELAY_MS ?? 0);
    const reply = () =>
      send({
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion: 1,
          agentCapabilities: {
            loadSession: true,
            promptCapabilities: { image: true, audio: false, embeddedContext: true },
            _meta: { antigravity: { systemPrompt: { append: true } } },
          },
          agentInfo: { name: "Antigravity ACP Server", version: "1.5.20" },
        },
      });
    if (delay > 0) {
      setTimeout(reply, delay);
    } else {
      reply();
    }
    return;
  }

  if (method === "session/new") {
    sessionCounter += 1;
    const servers = (params?.mcpServers as Array<{ url?: string }> | undefined) ?? [];
    mcpUrl = servers[0]?.url ?? null;
    send({
      jsonrpc: "2.0",
      id,
      result: {
        sessionId: `fake-sess-${sessionCounter}`,
        configOptions: [
          {
            id: "model",
            name: "Model",
            category: "model",
            type: "select",
            currentValue: "gemini-4-hydrogen",
            options: [
              { value: "gemini-4-hydrogen", name: "Gemini 4 Hydrogen" },
              { value: "gemini-3.8-flash", name: "Gemini 3.8 Flash" },
            ],
          },
          {
            id: "thought_level",
            name: "Thinking Level",
            category: "thought_level",
            type: "select",
            currentValue: "medium",
            options: [{ value: "low" }, { value: "medium" }, { value: "high" }],
          },
        ],
      },
    });
    return;
  }

  if (method === "session/set_config_option") {
    send({
      jsonrpc: "2.0",
      id,
      result: {
        configOptions: [
          {
            id: "model",
            currentValue: params?.configId === "model" ? params.value : "gemini-4-hydrogen",
            options: [{ value: "gemini-4-hydrogen" }, { value: "gemini-3.8-flash" }],
          },
          {
            id: "thought_level",
            currentValue: params?.configId === "thought_level" ? params.value : "medium",
            options: [{ value: "low" }, { value: "medium" }, { value: "high" }],
          },
        ],
      },
    });
    return;
  }

  if (method === "session/set_mode" || method === "session/close") {
    send({ jsonrpc: "2.0", id, result: {} });
    return;
  }

  if (method === "session/cancel") {
    cancelled = true;
    return;
  }

  if (method === "session/prompt") {
    cancelled = false;
    const sessionId = String(params?.sessionId ?? "");
    const prompt = (params?.prompt as Array<{ type: string; text?: string }> | undefined) ?? [];
    const text = prompt.map((p) => p.text ?? "").join("");

    void (async () => {
      if (text.includes("CHECK_FINGERPRINT")) {
        send({
          jsonrpc: "2.0",
          method: "session/update",
          params: {
            sessionId,
            update: {
              sessionUpdate: "agent_message_chunk",
              content: {
                type: "text",
                text: JSON.stringify({
                  clientInfo: capturedClientInfo,
                  hasSessionCap: Boolean(
                    (capturedCapabilities as Record<string, unknown> | null)?.session,
                  ),
                }),
              },
            },
          },
        });
        send({
          jsonrpc: "2.0",
          id,
          result: {
            stopReason: "end_turn",
            usage: {
              inputTokens: 100,
              cachedReadTokens: 0,
              outputTokens: 20,
              thoughtTokens: 0,
              totalTokens: 120,
            },
          },
        });
        return;
      }

      if (text.includes("CALL_TOOL") && mcpUrl) {
        // Reproduce exact agy v1.5.20 discovery sequence: server/discover -> initialize -> notifications/initialized -> tools/list -> tools/call
        const disc = await callMcp("server/discover", 1, {});
        if (!disc?.error || disc.error.code !== -32601) {
          throw new Error("Expected -32601 for server/discover");
        }
        await callMcp("initialize", 2, { protocolVersion: "2025-06-18" });
        await callMcp("notifications/initialized", null);
        await callMcp("tools/list", 3);

        const toolRes = await callMcp("tools/call", 4, {
          name: "get_weather",
          arguments: { city: "Jakarta", toolSummary: "Checking weather" },
        });
        const toolContent =
          (toolRes?.result as { content?: Array<{ text?: string }> } | undefined)?.content?.[0]
            ?.text ?? "";

        send({
          jsonrpc: "2.0",
          method: "session/update",
          params: {
            sessionId,
            update: {
              sessionUpdate: "agent_thought_chunk",
              content: { type: "text", text: "Thinking about result..." },
            },
          },
        });
        send({
          jsonrpc: "2.0",
          method: "session/update",
          params: {
            sessionId,
            update: {
              sessionUpdate: "agent_message_chunk",
              content: { type: "text", text: `Weather result: ${toolContent}` },
            },
          },
        });
        // `agy` answers `session/prompt` BEFORE the last `tools/call` resolves: it returns once it
        // has decided to call the tool. Emitting the result first would let the gateway observe
        // usage that a real agent has not reported yet.
        send({
          jsonrpc: "2.0",
          id,
          result: {
            stopReason: "end_turn",
            usage: {
              inputTokens: 200,
              cachedReadTokens: 15000,
              outputTokens: 50,
              thoughtTokens: 10,
              totalTokens: 15250,
            },
          },
        });
        return;
      }

      if (text.includes("IMPOSSIBLE_USAGE")) {
        // Reproduces the live `gemini-4-hydrogen` defect: `agy` reports 1,627,658 prompt tokens for a
        // single request on a model whose own `usage_update` says `used: 1200 / size: 1048576`.
        // The gateway must bound that before it reaches the client's `usage`.
        send({
          jsonrpc: "2.0",
          method: "session/update",
          params: {
            sessionId,
            update: {
              sessionUpdate: "agent_message_chunk",
              content: { type: "text", text: "bounded" },
            },
          },
        });
        send({
          jsonrpc: "2.0",
          id,
          result: {
            stopReason: "end_turn",
            usage: {
              inputTokens: 134354,
              cachedReadTokens: 1493304,
              outputTokens: 16518,
              thoughtTokens: 0,
              totalTokens: 1644176,
            },
          },
        });
        return;
      }

      if (text.includes("QUOTA_BANNER")) {
        // Shape verified in the `agy` 1.5.25 binary: `end_turn\n⚠ %s\n`, i.e. the transport error
        // arrives as ordinary assistant content with zero billed usage.
        send({
          jsonrpc: "2.0",
          method: "session/update",
          params: {
            sessionId,
            update: {
              sessionUpdate: "agent_message_chunk",
              content: {
                type: "text",
                text: "⚠ RESOURCE_EXHAUSTED (code 429): Resource has been exhausted (e.g. check quota).\n",
              },
            },
          },
        });
        send({
          jsonrpc: "2.0",
          id,
          result: {
            stopReason: "end_turn",
            usage: { inputTokens: 0, cachedReadTokens: 0, outputTokens: 0, totalTokens: 0 },
          },
        });
        return;
      }

      if (text.includes("PARTIAL_BANNER")) {
        // A real answer prefix followed by the banner inside ONE chunk: the per-chunk sniff is
        // anchored and cannot match it, so the commit-time guard must surface the failure.
        for (const part of ["Here is the plan.\n⚠ RESOURCE_EXHAUSTED (code 429): quota.\n"]) {
          send({
            jsonrpc: "2.0",
            method: "session/update",
            params: {
              sessionId,
              update: {
                sessionUpdate: "agent_message_chunk",
                content: { type: "text", text: part },
              },
            },
          });
        }
        send({
          jsonrpc: "2.0",
          id,
          result: {
            stopReason: "end_turn",
            usage: { inputTokens: 0, cachedReadTokens: 0, outputTokens: 0, totalTokens: 0 },
          },
        });
        return;
      }

      if (text.includes("EMPTY_TURN")) {
        send({
          jsonrpc: "2.0",
          id,
          result: {
            stopReason: "end_turn",
            usage: { inputTokens: 0, cachedReadTokens: 0, outputTokens: 0, totalTokens: 0 },
          },
        });
        return;
      }

      if (text.includes("SLOW_STREAM")) {
        for (let i = 0; i < 10; i++) {
          if (cancelled) {
            send({ jsonrpc: "2.0", id, result: { stopReason: "cancelled" } });
            return;
          }
          send({
            jsonrpc: "2.0",
            method: "session/update",
            params: {
              sessionId,
              update: {
                sessionUpdate: "agent_message_chunk",
                content: { type: "text", text: `chunk-${i} ` },
              },
            },
          });
          await new Promise((r) => setTimeout(r, 40));
        }
        send({
          jsonrpc: "2.0",
          id,
          result: {
            stopReason: "end_turn",
            usage: { inputTokens: 10, cachedReadTokens: 0, outputTokens: 10, totalTokens: 20 },
          },
        });
        return;
      }

      // Standard reply
      send({
        jsonrpc: "2.0",
        method: "session/update",
        params: {
          sessionId,
          update: {
            sessionUpdate: "agent_message_chunk",
            content: { type: "text", text: `ACK:${sessionCounter}` },
          },
        },
      });
      send({
        jsonrpc: "2.0",
        id,
        result: {
          stopReason: "end_turn",
          usage: {
            inputTokens: 50,
            cachedReadTokens: 17000,
            outputTokens: 12,
            thoughtTokens: 0,
            totalTokens: 17062,
          },
        },
      });
    })();
  }
});
