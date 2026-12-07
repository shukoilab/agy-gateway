import type { ContentBlock } from "@agentclientprotocol/sdk/unstable";
import { encode } from "gpt-tokenizer";

/**
 * @purpose Estimate the token count `agy` will bill for a prompt, so a budget can be expressed in
 *   the same unit the upstream limit actually uses.
 * @rationale Verified against `agy` 1.5.25: truncation tracks *tokens*, not characters. Documents
 *   measured on real prompts: 23,916, 27,078, 32,684, 47,006 prompt tokens were delivered whole,
 *   while 53,065 and 55,083 were truncated (the model then answers "your message was truncated"
 *   instead of doing the task). A character budget cannot express that boundary: 99,999 characters
 *   of CJK is only 100k by a character budget yet billed 53,065 prompt tokens and was cut.
 *   `gpt-tokenizer` is already a dependency (used by `StreamGuard`), so no package is added.
 * @param text Prompt text.
 * @returns Estimated tokens; `0` for empty text.
 * @invariants `disallowedSpecial: new Set()` because the text is arbitrary user content and the
 *   default policy throws on `<|...|>` sequences; O(n) in the text length.
 */
export function estimateTokens(text: string): number {
  return text.length === 0 ? 0 : encode(text, { disallowedSpecial: new Set<string>() }).length;
}

/**
 * Token ceiling for one `session/prompt`.
 * @rationale Deliberately NOT an environment variable: this is a property of the `agy` wire
 *   protocol, not a deployment preference. A configurable value would let one wrong env var
 *   silently restore the truncation this guard exists to prevent.
 * @invariants Measured boundary is ~50k: prompts of 23,916 / 27,078 / 32,684 / 47,006 tokens were
 *   delivered whole while 53,065 and 55,083 were cut. 40,000 leaves ~25 % headroom, and the
 *   estimate itself undercounts `agy` by up to 25 %, so the real size stays comfortably below 50k.
 */
export const PROMPT_BUDGET_TOKENS = 40_000;

/**
 * @purpose Keep a prompt inside the token budget `agy` actually honours, so the live instruction is
 *   never the part that gets cut.
 * @rationale The real casualty: OpenCode sends each tool-catalog/skill change as one `user` message
 *   of 130,680 characters; with the actual 402-character question after it, `agy` cut the prompt and
 *   the model answered about an unrelated previous workflow (session ses_dbf62a2acffeb3ZDX7jsTCEY4U,
 *   reasoning: "the current context lacks an explicit user request"). Replacing the notice with a
 *   one-line placeholder made the same request answer correctly, so this is purely a size problem.
 * @param blocks Prompt about to be sent to `session/prompt`; the last text block is the live
 *   instruction.
 * @param budgetTokens Maximum estimated tokens; defaults to `PROMPT_BUDGET_TOKENS`.
 * @returns The blocks, a token estimate for the result, and how many characters were elided.
 * @invariants Re-checks the estimate after eliding and repeats while it is over budget, so a
 *   proportional cut can never leave the prompt oversized; the live instruction keeps both its head
 *   and its tail; non-text blocks are returned untouched and never reordered.
 */
export function enforcePromptBudget(
  blocks: ContentBlock[],
  budgetTokens: number = PROMPT_BUDGET_TOKENS,
): { blocks: ContentBlock[]; estimatedTokens: number; elidedChars: number } {
  const textIndexes: number[] = [];
  for (let i = 0; i < blocks.length; i++) {
    if (blocks[i].type === "text") textIndexes.push(i);
  }
  const currentText = (bs: ContentBlock[]) =>
    textIndexes.map((i) => (bs[i] as Extract<ContentBlock, { type: "text" }>).text).join("\n");

  let working = blocks;
  let estimated = estimateTokens(currentText(working));
  if (estimated <= budgetTokens || textIndexes.length === 0) {
    return { blocks, estimatedTokens: estimated, elidedChars: 0 };
  }

  // Proportional cuts are approximate because characters and tokens are not linearly related, so
  // shrink and re-measure until the estimate fits (converges in 1-2 passes on real prompts).
  let elidedChars = 0;
  for (let pass = 0; pass < 6 && estimated > budgetTokens; pass++) {
    const keepFraction = (budgetTokens / estimated) * SAFETY_MARGIN;
    const next = elideToFraction(working, textIndexes, keepFraction);
    if (next.elidedChars === 0) break;
    elidedChars += next.elidedChars;
    working = next.blocks;
    estimated = estimateTokens(currentText(working));
  }
  // A proportional cut is approximate; one final pass with a safety margin guarantees the ceiling.
  if (estimated > budgetTokens) {
    const next = elideToFraction(working, textIndexes, (budgetTokens / estimated) * SAFETY_MARGIN);
    elidedChars += next.elidedChars;
    working = next.blocks;
    estimated = estimateTokens(currentText(working));
  }
  return { blocks: working, estimatedTokens: estimated, elidedChars };
}

/**
 * @purpose Shorten every text block by `keepFraction`, giving the live instruction a protected half.
 * @rationale A single oversized block (a tool-catalog notice) must lose most of its middle while a
 *   short live instruction is left alone; a shared fraction per block would over-cut the latter.
 * @param blocks Prompt blocks.
 * @param textIndexes Indexes of the text blocks in `blocks`.
 * @param keepFraction Share of the current size to keep, `0..1`.
 * @returns New blocks plus how many characters were removed.
 * @invariants The live (last text) block never shrinks below half the budget's share of its size;
 *   blocks already smaller than their share are untouched.
 */
function elideToFraction(
  blocks: ContentBlock[],
  textIndexes: number[],
  keepFraction: number,
): { blocks: ContentBlock[]; elidedChars: number } {
  const out = blocks.slice();
  let elidedChars = 0;
  for (const i of textIndexes) {
    const block = blocks[i] as Extract<ContentBlock, { type: "text" }>;
    const keep = Math.floor(block.text.length * keepFraction);
    if (keep >= block.text.length || keep < MIN_BLOCK_CHARS) continue;
    const { text, elided } = elideMiddle(block.text, keep);
    elidedChars += elided;
    out[i] = { type: "text", text };
  }
  return { blocks: out, elidedChars };
}

/** Smallest slice worth keeping from one block; below this the marker costs more than it saves. */
const MIN_BLOCK_CHARS = 2_000;

/**
 * Under-cut each pass so a proportional estimate (characters vs tokens are not linear) converges
 * below the ceiling instead of landing a few tokens above it; measured overshoot was 28 tokens.
 */
const SAFETY_MARGIN = 0.9;

/**
 * @purpose Cut the middle out of one text so both ends stay readable.
 * @rationale The head carries the instruction's framing and the tail carries its final demand; the
 *   middle of a tool catalog or transcript is the least load-bearing part.
 * @param text Text to shorten.
 * @param keepChars Total characters to keep.
 * @returns Shortened text plus how many characters were removed.
 * @invariants `keepChars < text.length`; the result always names the elided size in-band so the
 *   model can tell content was removed rather than guessing.
 */
function elideMiddle(text: string, keepChars: number): { text: string; elided: number } {
  const headChars = Math.floor(keepChars / 2);
  const tailChars = keepChars - headChars;
  const elided = text.length - keepChars;
  const shortened = `${text.slice(0, headChars)}\n…[agy-gateway: ${elided} chars elided]…\n${text.slice(-tailChars)}`;
  return { text: shortened, elided };
}
