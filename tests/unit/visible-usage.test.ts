import { describe, expect, it, vi } from "vitest";

/** Deterministic stand-in for the `gemma3` tokenizer: one token per character. */
const count = vi.hoisted(() => vi.fn((text: string) => text.length));
vi.mock("../../src/usage/token-count.js", () => ({ countTokens: count }));

import type { InternalCanonicalRequest } from "../../src/types/canonical.js";
import { buildVisibleUsage, visiblePromptText } from "../../src/usage/visible-usage.js";

/**
 * @purpose Lock the usage contract the client's context meter depends on.
 * @rationale Live defect (2026-12-13): a 10k-token conversation reported 100k+ from turn 2 because
 *   the route reported `agy`'s session-cumulative `cachedReadTokens` (up to 3,211,552 on a
 *   1,048,576 window) and reused the previous turn's sample on every in-flight tool step. Usage is
 *   now counted from the visible prompt and this turn's streamed text, mirroring the reference
 *   implementation: `prompt = count(prompt) + 1` (frame token), `completion = count(text) +
 *   count(thoughts)`, `total = prompt + completion`, `cached_tokens = 0`.
 */
function request(overrides: Partial<InternalCanonicalRequest> = {}): InternalCanonicalRequest {
  return {
    model: "gemini-4-hydrogen",
    thoughtLevel: "low",
    system: "You are terse.",
    messages: [{ role: "user", parts: [{ type: "text", text: "hello" }] }],
    tools: [
      {
        type: "function",
        function: {
          name: "shell",
          description: "Run a shell command",
          parameters: {
            type: "object",
            properties: { code: { type: "string", description: "Command to run" } },
            required: ["code"],
          },
        },
      },
    ],
    toolChoice: null,
    responseFormat: null,
    parallelToolCalls: true,
    stopSequences: [],
    maxOutputTokens: null,
    stream: true,
    includeUsage: true,
    ignoredParams: [],
    configHash: "test",
    ...overrides,
  };
}

describe("visiblePromptText", () => {
  it("includes the client system prompt, the transcript and the live instruction", () => {
    const text = visiblePromptText(request());
    expect(text).toContain("You are terse.");
    expect(text).toContain("hello");
  });

  it("includes tool names, descriptions and schema fields", () => {
    const text = visiblePromptText(request());
    expect(text).toContain("shell");
    expect(text).toContain("Run a shell command");
    expect(text).toContain("code");
    expect(text).toContain("Command to run");
  });
});

describe("buildVisibleUsage", () => {
  it("counts the visible prompt plus one frame token and the streamed text", () => {
    const req = request();
    const prompt = visiblePromptText(req).length;
    const usage = buildVisibleUsage(req, "ok", "thinking");

    expect(usage.prompt_tokens).toBe(prompt + 1);
    expect(usage.completion_tokens).toBe("ok".length + "thinking".length);
    expect(usage.completion_tokens_details.reasoning_tokens).toBe("thinking".length);
    expect(usage.prompt_tokens_details.cached_tokens).toBe(0);
    expect(usage.total_tokens).toBe(usage.prompt_tokens + usage.completion_tokens);
  });

  it("does not grow with the previous turn's session cache because it never reads agy counters", () => {
    const first = buildVisibleUsage(request(), "a", "");
    const second = buildVisibleUsage(request(), "b", "");
    expect(second.prompt_tokens).toBe(first.prompt_tokens);
  });

  it("falls back to the character estimate when the tokenizer is unavailable", () => {
    count.mockReturnValue(null as unknown as number);
    try {
      const usage = buildVisibleUsage(request(), "ok", "thought");
      expect(usage.prompt_tokens).toBeGreaterThan(0);
      expect(usage.total_tokens).toBe(usage.prompt_tokens + usage.completion_tokens);
    } finally {
      count.mockImplementation((text: string) => text.length);
    }
  });
});
