import { describe, expect, it } from "vitest";
import { enforcePromptBudget, estimateTokens } from "../../src/canonical/prompt-budget.js";

/**
 * @purpose Lock the token-budget guard that keeps the live instruction inside what `agy` reads.
 * @rationale Live failure (2026-12-07, session ses_dbf62a2acffeb3ZDX7jsTCEY4U): OpenCode sends a
 *   tool-catalog change as one `user` message of 130,680 chars; with the real question after it,
 *   `agy` cut the prompt and the model answered about a previous workflow — the question never
 *   arrived. Measured truncation boundary: 23,916 / 27,078 / 32,684 / 47,006 prompt tokens were
 *   delivered whole, 53,065 and 55,083 were cut, so the limit is ~50k tokens, not characters.
 */
const text = (t: string) => ({ type: "text" as const, text: t });
const CJK = "网关将每个请求路由到单个会话中，确保内容不被截断，并且问题始终保留。\n";

describe("estimateTokens", () => {
  it("counts CJK far denser than latin", () => {
    expect(estimateTokens(CJK.repeat(100))).toBeGreaterThan(estimateTokens("word ".repeat(200)));
  });

  it("returns 0 for empty text", () => {
    expect(estimateTokens("")).toBe(0);
  });
});

describe("enforcePromptBudget", () => {
  it("leaves a prompt that fits untouched", () => {
    const blocks = [text("history"), text("question")];
    const out = enforcePromptBudget(blocks, 40_000);
    expect(out.elidedChars).toBe(0);
    expect(out.blocks).toBe(blocks);
  });

  it("keeps the live instruction whole behind an oversized notice", () => {
    // The shape of the failing request: a huge notice then a small live question. Real prose is
    // used because a repeated single character tokenizes far more efficiently than a catalog does.
    const notice = `The Code Mode tool catalog has changed.\n${"skill guidance line for the catalog.\n".repeat(7_500)}`;
    const question = "masih banyak issue, coba check cookies/.pool-state.json dan trace.";
    const out = enforcePromptBudget([text(notice), text(question)], 40_000);

    expect(out.elidedChars).toBeGreaterThan(0);
    expect(out.estimatedTokens).toBeLessThanOrEqual(40_000);
    expect((out.blocks.at(-1) as { text: string }).text).toBe(question);
  });

  it("holds the budget for token-dense content a character budget would miss", () => {
    // 99,999 CJK characters is 100k by a character budget yet bills ~53k prompt tokens.
    const dense = CJK.repeat(Math.ceil(99_999 / CJK.length)).slice(0, 99_999);
    const out = enforcePromptBudget([text(dense), text("Reply with ZULU-9c1f.")], 40_000);

    expect(out.elidedChars).toBeGreaterThan(0);
    expect(out.estimatedTokens).toBeLessThanOrEqual(40_000);
    expect((out.blocks.at(-1) as { text: string }).text).toBe("Reply with ZULU-9c1f.");
  });

  it("keeps both ends of an oversized live instruction", () => {
    const long = `HEAD_MARKER${"y".repeat(200_000)}TAIL_MARKER`;
    const out = enforcePromptBudget([text(long)], 40_000);
    const live = (out.blocks.at(-1) as { text: string }).text;

    expect(live.startsWith("HEAD_MARKER")).toBe(true);
    expect(live.endsWith("TAIL_MARKER")).toBe(true);
    expect(live).toContain("chars elided");
    expect(out.estimatedTokens).toBeLessThanOrEqual(40_000);
  });

  it("never touches non-text blocks or reorders them", () => {
    const image = { type: "image" as const, data: "quJD", mimeType: "image/png" };
    const out = enforcePromptBudget([text(CJK.repeat(5_000)), image, text("ask")], 20_000);
    expect(out.blocks[1]).toBe(image);
    expect(out.blocks.at(-1)).toEqual(text("ask"));
  });
});
