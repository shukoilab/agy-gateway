import { describe, expect, it } from "vitest";
import { mapAcpUsageToOpenAI } from "../../src/http/streaming/sse-writer.js";

describe("ACP -> OpenAI Usage Math (Verified from zed_agy_acp.md)", () => {
  it("matches trace #39 exact token accounting", () => {
    const usage = mapAcpUsageToOpenAI({
      inputTokens: 2144,
      cachedReadTokens: 15541,
      outputTokens: 375,
      totalTokens: 18060,
    });
    expect(usage.prompt_tokens).toBe(17685);
    expect(usage.prompt_tokens_details.cached_tokens).toBe(15541);
    expect(usage.completion_tokens).toBe(375);
    expect(usage.completion_tokens_details.reasoning_tokens).toBe(0);
    expect(usage.total_tokens).toBe(18060);
  });

  it("matches trace #164 exact token accounting with thoughtTokens", () => {
    const usage = mapAcpUsageToOpenAI({
      inputTokens: 25112,
      cachedReadTokens: 21687,
      outputTokens: 1613,
      thoughtTokens: 861,
      totalTokens: 48412,
    });
    expect(usage.prompt_tokens).toBe(46799);
    expect(usage.prompt_tokens_details.cached_tokens).toBe(21687);
    expect(usage.completion_tokens).toBe(1613);
    expect(usage.completion_tokens_details.reasoning_tokens).toBe(861);
    expect(usage.total_tokens).toBe(48412);
  });

  it("handles missing usage on cancelled turns safely", () => {
    const usage = mapAcpUsageToOpenAI(undefined);
    expect(usage.prompt_tokens).toBe(0);
    expect(usage.completion_tokens).toBe(0);
    expect(usage.total_tokens).toBe(0);
  });
});
