import { describe, expect, it } from "vitest";
import { UpstreamRateLimitError } from "../../src/acp/worker.js";
import {
  assertUpstreamProducedOutput,
  isUpstreamFailureBanner,
} from "../../src/http/turn-outcome.js";

/**
 * @purpose Regression coverage for the empty-turn guard.
 * @rationale Live failure (agy 1.5.23/1.5.25, 2026-12-05 22:5x WIB): after 8 upstream
 *   `RESOURCE_EXHAUSTED` retries, `session/prompt` resolved with `end_turn` and no chunks, so the
 *   gateway answered HTTP 200 with 0 tokens and clients retried the "successful" empty turn.
 */
describe("assertUpstreamProducedOutput", () => {
  it("rejects an empty turn with no billed usage (S1 regression)", () => {
    expect(() =>
      assertUpstreamProducedOutput({
        toolCallCount: 0,
        contentChars: 0,
        thoughtChars: 0,
        usage: { inputTokens: 0, cachedReadTokens: 0, outputTokens: 0, totalTokens: 0 },
      }),
    ).toThrow(UpstreamRateLimitError);
  });

  it("rejects an empty turn with no usage payload at all", () => {
    expect(() =>
      assertUpstreamProducedOutput({
        toolCallCount: 0,
        contentChars: 0,
        thoughtChars: 0,
        usage: undefined,
      }),
    ).toThrow(UpstreamRateLimitError);
  });

  it("maps the thrown error to HTTP 429 rate_limit_exceeded", () => {
    try {
      assertUpstreamProducedOutput({
        toolCallCount: 0,
        contentChars: 0,
        thoughtChars: 0,
        usage: null,
      });
      expect.unreachable("expected UpstreamRateLimitError");
    } catch (err) {
      expect(err).toBeInstanceOf(UpstreamRateLimitError);
      expect((err as UpstreamRateLimitError).statusCode).toBe(429);
      expect((err as UpstreamRateLimitError).code).toBe("rate_limit_exceeded");
    }
  });

  it("accepts a turn that returned visible content", () => {
    expect(() =>
      assertUpstreamProducedOutput({
        toolCallCount: 0,
        contentChars: 3,
        thoughtChars: 0,
        usage: { inputTokens: 0, cachedReadTokens: 0, outputTokens: 0 },
      }),
    ).not.toThrow();
  });

  it("accepts a turn that returned only reasoning", () => {
    expect(() =>
      assertUpstreamProducedOutput({
        toolCallCount: 0,
        contentChars: 0,
        thoughtChars: 42,
        usage: null,
      }),
    ).not.toThrow();
  });

  it("accepts a tool-call turn with no text", () => {
    expect(() =>
      assertUpstreamProducedOutput({
        toolCallCount: 2,
        contentChars: 0,
        thoughtChars: 0,
        usage: null,
      }),
    ).not.toThrow();
  });

  it("rejects a banner-only turn even though it carries content chars (live quota shape)", () => {
    const banner =
      "⚠ RESOURCE_EXHAUSTED (code 429): Resource has been exhausted (e.g. check quota).\n";
    expect(() =>
      assertUpstreamProducedOutput({
        toolCallCount: 0,
        contentChars: banner.length,
        thoughtChars: 0,
        content: banner,
        usage: { inputTokens: 0, cachedReadTokens: 0, outputTokens: 0, totalTokens: 0 },
      }),
    ).toThrow(UpstreamRateLimitError);
  });

  it("accepts an empty-text turn that still billed tokens (refusal/stop)", () => {
    expect(() =>
      assertUpstreamProducedOutput({
        toolCallCount: 0,
        contentChars: 0,
        thoughtChars: 0,
        usage: { inputTokens: 1200, cachedReadTokens: 0, outputTokens: 0 },
      }),
    ).not.toThrow();
  });
});

describe("isUpstreamFailureBanner", () => {
  it("matches the exact banner agy emits as assistant content", () => {
    expect(
      isUpstreamFailureBanner(
        "⚠ RESOURCE_EXHAUSTED (code 429): Resource has been exhausted (e.g. check quota).\n",
      ),
    ).toBe(true);
  });

  it("accepts the emoji variant and leading whitespace", () => {
    expect(isUpstreamFailureBanner("  ⚠️ PERMISSION_DENIED (code 403): nope\n")).toBe(true);
  });

  it("does not match prose that merely mentions an error", () => {
    expect(isUpstreamFailureBanner("Here is why you saw code 429 earlier:\n")).toBe(false);
    expect(isUpstreamFailureBanner("The API returned an error (code 429) at 10:00.")).toBe(false);
  });

  it("matches agy's executor-construction failure banner", () => {
    // Observed live while replaying a real compaction request: duplicate MCP tool names made agy
    // answer with this text as content and 0 output tokens, which the client read as success.
    expect(
      isUpstreamFailureBanner(
        ' \u26a0 failed to construct executor: tool name conflict: multiple tools resolved with name "mcp_bridge_grep"',
      ),
    ).toBe(true);
  });

  it("does not match a normal answer", () => {
    expect(isUpstreamFailureBanner("PONG")).toBe(false);
  });
});
