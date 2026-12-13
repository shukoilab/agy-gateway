import { buildClientSystemBlock, buildColdPromptBlocks } from "../canonical/flatten.js";
import { estimateTokens } from "../canonical/prompt-budget.js";
import type { InternalCanonicalRequest } from "../types/canonical.js";
import type { OpenAIUsage } from "../types/openai.js";
import { countTokens } from "./token-count.js";

/**
 * @purpose Build OpenAI `usage` from the visible request and response text instead of `agy`'s
 *   counters, which are cumulative for the session rather than per prompt.
 * @rationale Live defect: a 10k-token conversation reported 100k+ after one turn because
 *   `agy` returns the session's cache volume in `cachedReadTokens` (up to 3,211,552 on a 1M
 *   window) and the route reused the previous turn's sample on every in-flight tool step. The
 *   reference implementation counts visible text with the same `gemma3` tokenizer and reports
 *   `prompt = count(prompt) + 1`, `completion = count(text) + count(thoughts)`; the `+1` is the
 *   request frame token, which generated text does not carry.
 * @param req Canonical request (full client history, system prompt and tool schemas).
 * @param completionText Assistant text emitted in this turn.
 * @param reasoningText Thought text emitted in this turn.
 * @returns Usage with `cached_tokens: 0` and `total_tokens == prompt + completion`.
 * @invariants Non-negative integers; a tokenizer failure falls back to the local character
 *   estimate so the request is never failed by counting.
 */
export function buildVisibleUsage(
  req: InternalCanonicalRequest,
  completionText: string,
  reasoningText: string,
): OpenAIUsage {
  const prompt = countOrEstimate(visiblePromptText(req)) + 1;
  const reasoning = reasoningText.length === 0 ? 0 : countOrEstimate(reasoningText);
  const completion = countOrEstimate(completionText) + reasoning;
  return {
    prompt_tokens: prompt,
    completion_tokens: completion,
    total_tokens: prompt + completion,
    prompt_tokens_details: {
      cached_tokens: 0,
      audio_tokens: 0,
    },
    completion_tokens_details: {
      reasoning_tokens: reasoning,
      audio_tokens: 0,
    },
  };
}

/**
 * @purpose The client-visible prompt text in the shape the model receives it.
 * @param req Canonical request.
 * @returns System prompt, cold-play transcript, live instruction and tool declarations.
 * @invariants Deterministic for one request, so the same count can be reused while a tool turn is
 *   still in flight; image bytes are not text and are not counted.
 */
export function visiblePromptText(req: InternalCanonicalRequest): string {
  const parts: string[] = [];
  const system = buildClientSystemBlock(req);
  if (system?.type === "text") parts.push(system.text);
  for (const block of buildColdPromptBlocks(req)) {
    if (block.type === "text") parts.push(block.text);
  }
  for (const tool of req.tools) collectText(tool.function, parts);
  return parts.join("\n");
}

/** Collect the textual fields of a tool declaration, matching how Gemini counts tool schemas. */
function collectText(value: unknown, out: string[]): void {
  if (typeof value === "string") {
    out.push(value);
  } else if (Array.isArray(value)) {
    for (const item of value) collectText(item, out);
  } else if (value !== null && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) {
      out.push(key);
      collectText(item, out);
    }
  }
}

function countOrEstimate(text: string): number {
  return countTokens(text) ?? estimateTokens(text);
}
