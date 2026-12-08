import { describe, expect, it } from "vitest";
import { clampUsageToContext, mapAcpUsageToOpenAI } from "../../src/http/streaming/sse-writer.js";

/**
 * @purpose Lock the bounded-usage guard against the real oversized payload `agy` produced.
 * @rationale Live defect (session local-4e434837, model gemini-4-hydrogen): one `tool_resume` turn
 *   resolved with prompt_tokens 1,627,658 / cached_tokens 1,493,304 while the same worker's own
 *   `usage_update` tracked `used: 129,175 / size: 1,048,576`, and the largest message in that
 *   167-message request was 54,225 chars. The prefix sum of the preceding turns in the worker
 *   (52,825 → 128,116, 15 distinct prefixes) is 1,515,001, i.e. the report was the session's
 *   cumulative cache volume, not one prompt. Unclamped it flowed into API `usage` and `/metrics`,
 *   so a downstream harness counted ~1.6M tokens for a single first prompt.
 */
const CONTEXT_SIZE = 1_048_576;

describe("clampUsageToContext", () => {
  it("bounds the live 1,627,658-token report to what the worker itself tracked", () => {
    const raw = mapAcpUsageToOpenAI({
      inputTokens: 134_354,
      cachedReadTokens: 1_493_304,
      outputTokens: 16_518,
      thoughtTokens: 10_741,
      totalTokens: 1_644_176,
    });
    expect(raw.prompt_tokens).toBe(1_627_658);

    // 129,175 is the `usage_update.used` the same worker logged for that request.
    const CONTEXT_USED = 129_175;
    const bounded = clampUsageToContext(raw, CONTEXT_SIZE, CONTEXT_USED);
    expect(bounded.prompt_tokens).toBe(CONTEXT_USED);
    expect(bounded.total_tokens).toBe(CONTEXT_USED + 16_518);
    // The cached/un-cached split is preserved proportionally, not invented.
    expect(bounded.prompt_tokens_details.cached_tokens).toBe(
      Math.round(CONTEXT_USED * (1_493_304 / 1_627_658)),
    );
    expect(bounded.prompt_tokens_details.impossible_tokens).toBe(1_627_658 - CONTEXT_USED);
    // Output tokens are not bounded by the input window.
    expect(bounded.completion_tokens).toBe(16_518);
    expect(bounded.completion_tokens_details.reasoning_tokens).toBe(10_741);
  });

  it("leaves a usage that fits untouched, so normal turns never gain a marker", () => {
    const raw = mapAcpUsageToOpenAI({
      inputTokens: 2_144,
      cachedReadTokens: 15_541,
      outputTokens: 375,
      totalTokens: 18_060,
    });
    expect(clampUsageToContext(raw, CONTEXT_SIZE)).toBe(raw);
    expect(clampUsageToContext(raw, CONTEXT_SIZE).prompt_tokens_details.impossible_tokens).toBe(
      undefined,
    );
  });

  it("is inert when the worker has not advertised a context window", () => {
    const raw = mapAcpUsageToOpenAI({ inputTokens: 2_000_000, outputTokens: 5 });
    expect(clampUsageToContext(raw, 0)).toBe(raw);
    expect(clampUsageToContext(raw, undefined)).toBe(raw);
    // Without a tracker value the window itself is the ceiling.
    expect(clampUsageToContext(raw, CONTEXT_SIZE).prompt_tokens).toBe(CONTEXT_SIZE);
  });
});
