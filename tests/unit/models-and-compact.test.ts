import type { ServerResponse } from "node:http";
import type { Logger } from "pino";
import { describe, expect, it, vi } from "vitest";
import { ModelRegistry } from "../../src/acp/models.js";
import { AgyWorker } from "../../src/acp/worker.js";
import { canonicalizeArguments } from "../../src/canonical/hash.js";
import { loadConfig } from "../../src/config.js";
import {
  handleGetAnthropicModel,
  handleGetModel,
  handleListAnthropicModels,
  handleListModels,
} from "../../src/http/routes/models.js";
import { mapOpenAIUsageToAnthropic } from "../../src/http/transform/anthropic.js";
import { constantTimeEquals } from "../../src/utils/crypto.js";

function createMockRes() {
  let statusCode = 0;
  let body = "";
  const res = {
    writeHead(code: number) {
      statusCode = code;
      return res;
    },
    end(chunk?: string) {
      body = chunk ?? "";
    },
  } as unknown as ServerResponse;
  return {
    res,
    getStatus: () => statusCode,
    getJson: () => JSON.parse(body) as Record<string, unknown>,
  };
}

function createSilentLogger(): Logger {
  const logger = {
    warn: vi.fn(),
    debug: vi.fn(),
    info: vi.fn(),
    error: vi.fn(),
    child: () => logger,
  } as unknown as Logger;
  return logger;
}

const COMPACT_MOCK_ACP_SCRIPT = `
const { createInterface } = require("node:readline");
const rl = createInterface({ input: process.stdin });
rl.on("line", (line) => {
  if (!line.trim()) return;
  const msg = JSON.parse(line);
  if (msg.method === "initialize") {
    process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: msg.id, result: { protocolVersion: 1 } }) + "\\n");
  } else if (msg.method === "session/new") {
    process.stdout.write(JSON.stringify({
      jsonrpc: "2.0",
      id: msg.id,
      result: {
        sessionId: "s-compact",
        configOptions: [
          { id: "model", name: "Model", type: "select", currentValue: "gemini-4-hydrogen", options: [{ value: "gemini-4-hydrogen", name: "Gemini 4 Hydrogen" }] },
          { id: "thought_level", name: "Thinking Level", type: "select", currentValue: "medium", options: [{ value: "low", name: "Low" }, { value: "medium", name: "Medium" }] }
        ]
      }
    }) + "\\n");
  } else if (msg.method === "session/set_config_option" || msg.method === "session/set_mode" || msg.method === "session/close") {
    process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: msg.id, result: {} }) + "\\n");
  } else if (msg.method === "session/prompt") {
    const text = msg.params?.prompt?.[0]?.text;
    if (text === "/compact") {
      // Emit message chunk (must be suppressed), usage_update (must be applied), and config_option_update (must be applied)
      process.stdout.write(JSON.stringify({
        jsonrpc: "2.0",
        method: "session/update",
        params: { sessionId: "s-compact", update: { sessionUpdate: "agent_message_chunk", content: { type: "text", text: "SUPPRESSED" } } }
      }) + "\\n");
      process.stdout.write(JSON.stringify({
        jsonrpc: "2.0",
        method: "session/update",
        params: { sessionId: "s-compact", update: { sessionUpdate: "usage_update", used: 1200, size: 1048576 } }
      }) + "\\n");
      process.stdout.write(JSON.stringify({
        jsonrpc: "2.0",
        method: "session/update",
        params: {
          sessionId: "s-compact",
          update: {
            sessionUpdate: "config_option_update",
            configOptions: [
              { id: "model", name: "Model", type: "select", currentValue: "gemini-4-hydrogen", options: [{ value: "gemini-4-hydrogen", name: "Gemini 4 Hydrogen" }] },
              { id: "thought_level", name: "Thinking Level", type: "select", currentValue: "high", options: [{ value: "low", name: "Low" }, { value: "medium", name: "Medium" }, { value: "high", name: "High" }] }
            ]
          }
        }
      }) + "\\n");
      process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: msg.id, result: { stopReason: "end_turn" } }) + "\\n");
    }
  }
});
`;

describe("ModelRegistry & /v1/models schema completeness", () => {
  it("flattens model metadata (no x_agy) and exposes Anthropic capabilities/max_input_tokens with alias resolution", () => {
    const registry = new ModelRegistry();
    registry.updateFromSessionModels({
      availableModels: [
        { modelId: "gemini-4-hydrogen-low", name: "Gemini 4 Hydrogen (Low)" },
        { modelId: "gemini-4-hydrogen-medium", name: "Gemini 4 Hydrogen (Medium)" },
        { modelId: "gemini-4-hydrogen-high", name: "Gemini 4 Hydrogen (High)" },
        { modelId: "gemini-4-hydrogen-xhigh", name: "Gemini 4 Hydrogen (XHigh)" },
      ],
      currentModelId: "gemini-4-hydrogen-high",
    });
    registry.updateFromConfigOptions([
      {
        id: "thought_level",
        options: [{ value: "low" }, { value: "medium" }, { value: "high" }, { value: "xhigh" }],
      },
      {
        id: "model",
        currentValue: "gemini-4-hydrogen",
        options: [{ value: "gemini-4-hydrogen", name: "Gemini 4 Hydrogen" }],
      },
    ]);

    // Effort variants collapse onto one base model with aggregated reasoning levels.
    expect(registry.listModels().map((m) => m.id)).toEqual(["gemini-4-hydrogen"]);
    expect(registry.getModel("gemini-4-hydrogen")?.allowedThoughtLevels).toEqual([
      "low",
      "medium",
      "high",
      "xhigh",
    ]);
    expect(registry.getModel("gemini-4-hydrogen")?.name).toBe("Gemini 4 Hydrogen");

    // OpenAI shape: metadata flattened to the top level, no x_agy wrapper.
    const list = createMockRes();
    handleListModels(list.res, registry);
    expect(list.getStatus()).toBe(200);
    const data = (list.getJson().data as Array<Record<string, unknown>>)[0];
    expect(data).toMatchObject({
      id: "gemini-4-hydrogen",
      name: "Gemini 4 Hydrogen",
      object: "model",
      owned_by: "antigravity",
      reasoning: true,
      reasoning_options: [{ type: "effort", values: ["low", "medium", "high", "xhigh"] }],
    });
    expect(data.x_agy).toBeUndefined();

    registry.updateContextWindow("gemini-4-hydrogen", 1_048_576);

    const getOpenAI = createMockRes();
    handleGetModel(getOpenAI.res, registry, "claude-sonnet-4-6", {
      "claude-sonnet-4-6": "gemini-4-hydrogen",
    });
    expect(getOpenAI.getStatus()).toBe(200);
    expect(getOpenAI.getJson()).toMatchObject({
      id: "gemini-4-hydrogen",
      object: "model",
      owned_by: "antigravity",
    });
    expect(getOpenAI.getJson().x_agy).toBeUndefined();

    const listAnthropic = createMockRes();
    handleListAnthropicModels(listAnthropic.res, registry);
    expect(listAnthropic.getStatus()).toBe(200);
    const anthModel = (listAnthropic.getJson().data as Array<Record<string, unknown>>)[0];
    expect(anthModel).toMatchObject({
      type: "model",
      id: "gemini-4-hydrogen",
      display_name: "Gemini 4 Hydrogen",
      max_input_tokens: 1_048_576,
      capabilities: {
        effort: {
          supported: true,
          low: { supported: true },
          medium: { supported: true },
          high: { supported: true },
          xhigh: { supported: true },
        },
      },
    });
    expect(anthModel.x_agy).toBeUndefined();

    const getAnthropic = createMockRes();
    handleGetAnthropicModel(getAnthropic.res, registry, "claude-sonnet-4-6", {
      "claude-sonnet-4-6": "gemini-4-hydrogen",
    });
    expect(getAnthropic.getStatus()).toBe(200);
    expect(getAnthropic.getJson().id).toBe("gemini-4-hydrogen");
  });

  it("splits an effort-suffixed model id into base model plus thought level", () => {
    const registry = new ModelRegistry();
    registry.updateFromSessionModels({
      availableModels: [
        { modelId: "gemini-4-hydrogen-low", name: "Gemini 4 Hydrogen (Low)" },
        { modelId: "gemini-4-hydrogen-high", name: "Gemini 4 Hydrogen (High)" },
      ],
    });

    expect(registry.splitModelId("gemini-4-hydrogen-low")).toEqual({
      model: "gemini-4-hydrogen",
      effort: "low",
    });
    expect(registry.splitModelId("gemini-4-hydrogen")).toEqual({
      model: "gemini-4-hydrogen",
      effort: null,
    });
    // A suffixed id resolves to the base descriptor so `hasModel` accepts it.
    expect(registry.resolveModelId("gemini-4-hydrogen-high")).toBe("gemini-4-hydrogen");
  });
});

describe("AgyWorker compaction & suppressUpdates", () => {
  it("delivers usage_update and config_option_update during compact() while suppressing message chunks and restoring IDLE", async () => {
    process.env.COMPACT_MOCK_ACP_CODE = COMPACT_MOCK_ACP_SCRIPT;
    const config = loadConfig({
      ...process.env,
      AGY_BIN_PATH: process.execPath,
      AGY_BIN_ARGS: "-e eval(process.env.COMPACT_MOCK_ACP_CODE)",
      SANDBOX_CWD: process.cwd(),
    });
    const registry = new ModelRegistry();
    const worker = new AgyWorker(config, createSilentLogger(), registry);

    try {
      await worker.initialize();
      await worker.createSession({
        mcpUrl: null,
        systemPrompt: "sys",
        model: "gemini-4-hydrogen",
        thoughtLevel: "medium",
      });
      worker.contextUsed = 900_000;

      const onMessageChunk = vi.fn();
      const onUsageUpdate = vi.fn();
      worker.setActiveSink({
        onThoughtChunk: vi.fn(),
        onMessageChunk,
        onUsageUpdate,
      });

      const ok = await worker.compact();
      expect(ok).toBe(true);
      expect(worker.state).toBe("IDLE");
      expect(worker.contextUsed).toBe(1200);
      expect(worker.contextSize).toBe(1_048_576);
      expect(onMessageChunk).not.toHaveBeenCalled();
      expect(onUsageUpdate).not.toHaveBeenCalled();
      expect(registry.getModel("gemini-4-hydrogen")?.allowedThoughtLevels).toEqual([
        "low",
        "medium",
        "high",
      ]);
      expect(registry.getModel("gemini-4-hydrogen")?.contextWindow).toBe(1_048_576);
    } finally {
      await worker.destroy();
    }
  });

  it("rejects concurrent sendPrompt() calls instead of overwriting activePromptPromise", async () => {
    process.env.COMPACT_MOCK_ACP_CODE = COMPACT_MOCK_ACP_SCRIPT;
    const config = loadConfig({
      ...process.env,
      AGY_BIN_PATH: process.execPath,
      AGY_BIN_ARGS: "-e eval(process.env.COMPACT_MOCK_ACP_CODE)",
      SANDBOX_CWD: process.cwd(),
      PROMPT_TIMEOUT_MS: "5000",
    });
    const worker = new AgyWorker(config, createSilentLogger(), new ModelRegistry());

    try {
      await worker.initialize();
      await worker.createSession({
        mcpUrl: null,
        systemPrompt: "sys",
        model: "gemini-4-hydrogen",
        thoughtLevel: "medium",
      });
      const first = worker.sendPrompt([{ type: "text", text: "hang" }], 5000).catch((e) => e);
      await expect(worker.sendPrompt([{ type: "text", text: "second" }], 5000)).rejects.toThrow(
        "Worker already has an active prompt",
      );
      await worker.destroy();
      await first;
    } finally {
      await worker.destroy();
    }
  });

  it("reports failure when the agent answers /compact without summarizing", async () => {
    // Verified against agy 1.5.21: `/compact` on a fresh or already-compact session resolves
    // `end_turn` with a refusal message. A resolved prompt must never be reported as success.
    const script = COMPACT_MOCK_ACP_SCRIPT.replace(
      'text: "SUPPRESSED"',
      'text: "Nothing to compact yet — this is the start of the conversation."',
    );
    process.env.COMPACT_MOCK_ACP_CODE = script;
    const config = loadConfig({
      ...process.env,
      AGY_BIN_PATH: process.execPath,
      AGY_BIN_ARGS: "-e eval(process.env.COMPACT_MOCK_ACP_CODE)",
      SANDBOX_CWD: process.cwd(),
    });
    const worker = new AgyWorker(config, createSilentLogger(), new ModelRegistry());

    try {
      await worker.initialize();
      await worker.createSession({
        mcpUrl: null,
        systemPrompt: "sys",
        model: "gemini-4-hydrogen",
        thoughtLevel: "medium",
      });
      await expect(worker.compact()).resolves.toBe(false);
    } finally {
      await worker.destroy();
    }
  });
});

describe("Anthropic usage mapping, canonicalizeArguments, and constantTimeEquals", () => {
  it("subtracts cached_tokens from prompt_tokens and clamps at 0", () => {
    expect(
      mapOpenAIUsageToAnthropic({
        prompt_tokens: 22927,
        completion_tokens: 979,
        total_tokens: 23906,
        prompt_tokens_details: { cached_tokens: 20597 },
        completion_tokens_details: { reasoning_tokens: 0 },
      }),
    ).toEqual({
      input_tokens: 2330,
      output_tokens: 979,
      cache_creation_input_tokens: 0,
      cache_read_input_tokens: 20597,
    });

    // Clamps negative input_tokens to 0 if upstream reports inconsistent numbers
    expect(
      mapOpenAIUsageToAnthropic({
        prompt_tokens: 100,
        completion_tokens: 10,
        total_tokens: 110,
        prompt_tokens_details: { cached_tokens: 500 },
        completion_tokens_details: { reasoning_tokens: 0 },
      }).input_tokens,
    ).toBe(0);
  });

  it("trims non-JSON arguments in canonicalizeArguments and verifies constantTimeEquals", () => {
    expect(canonicalizeArguments('{"b":2,"a":1}')).toBe('{"a":1,"b":2}');
    expect(canonicalizeArguments("  not-json  ")).toBe("not-json");
    expect(constantTimeEquals("secret-abc", "secret-abc")).toBe(true);
    expect(constantTimeEquals("secret-abc", "secret")).toBe(false);
    expect(constantTimeEquals("secret-abc", "secret-xyz")).toBe(false);
  });
});
