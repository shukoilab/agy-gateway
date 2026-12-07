import { UpstreamRateLimitError } from "../acp/worker.js";
import type { AcpUsagePayload } from "./streaming/sse-writer.js";

/**
 * @purpose Detect the failure banner `agy` emits as assistant CONTENT when the upstream request
 *   fails after its own retries.
 * @rationale Verified in the `agy` 1.5.25 binary: the turn-ending notification is formatted
 *   `end_turn\n⚠ %s\n` where `%s` is the transport error, so the banner arrives as a normal
 *   `agent_message_chunk`. A content-length check therefore cannot tell a real answer from a
 *   quota failure (observed live: an 80-char `⚠ RESOURCE_EXHAUSTED (code 429): ...` was stored as
 *   the assistant reply while the same turn billed zero tokens).
 * @param text Candidate line (leading whitespace is kept by the stop-sequence guard).
 * @returns `true` when `text` is exactly that banner: a warning carrying an HTTP code, or
 *   `agy`'s executor-construction failure.
 * @invariants Only an anchored banner matches; prose that merely mentions errors does not.
 */
export function isUpstreamFailureBanner(text: string): boolean {
  // Two shapes reach assistant content, both verified against agy 1.5.25:
  //   "⚠ RESOURCE_EXHAUSTED (code 429): ..."      (upstream refused the request)
  //   "⚠ failed to construct executor: ..."        (agy could not build the turn, e.g. duplicate
  //      tool names: observed live as 'tool name conflict: multiple tools resolved with name
  //      "mcp_bridge_grep"', delivered as a 200 with empty content and zero billed tokens).
  return /^\s*⚠️?\s+(\S.*\(code \d{3}\)|failed to construct executor)/.test(text);
}

/**
 * @purpose Detect a turn whose visible text ENDS with the failure banner.
 * @rationale `agy` appends its banner to whatever it had already streamed before the upstream call
 *   failed, so an anchored whole-text test misses `answer ...\n⚠ RESOURCE_EXHAUSTED (code 429): …`.
 * @param text Assistant text accumulated for the turn.
 * @returns `true` when the last non-empty line is a failure banner.
 * @invariants Empty or banner-free text is never matched.
 */
export function endsWithUpstreamFailureBanner(text: string): boolean {
  const lines = text.split("\n").filter((line) => line.trim().length > 0);
  const last = lines[lines.length - 1];
  return last !== undefined && isUpstreamFailureBanner(last);
}

/**
 * @purpose Reject a turn that produced no usable output and reported no billed usage.
 * @rationale Verified on `agy` 1.5.23/1.5.25: when the upstream returns `RESOURCE_EXHAUSTED`, the
 *   ACP server retries 8 times and then resolves `session/prompt` with `stopReason: "end_turn"`,
 *   no chunks and no `usage` — or with the banner alone as content. Without this check the gateway
 *   answered HTTP 200 with 0 tokens, which made clients treat a quota failure as a successful
 *   empty answer and retry forever.
 * @param input Accumulated turn output, the accumulated assistant text, and the ACP usage payload.
 * @throws UpstreamRateLimitError when the turn carries no real output and no billed tokens.
 * @invariants A turn that billed any token is never rejected, even with no visible text; text that
 *   merely mentions an error is still an answer.
 */
export function assertUpstreamProducedOutput(input: {
  toolCallCount: number;
  contentChars: number;
  thoughtChars: number;
  usage?: AcpUsagePayload | null;
  /** Assistant text accumulated so far, so an `agy` failure banner is not mistaken for output. */
  content?: string;
}): void {
  if (input.toolCallCount > 0 || input.thoughtChars > 0) return;
  const bannerOnly = input.content !== undefined && endsWithUpstreamFailureBanner(input.content);
  if (input.contentChars > 0 && !bannerOnly) return;
  const billed =
    (input.usage?.inputTokens ?? 0) + (input.usage?.cachedReadTokens ?? 0) > 0 ||
    (input.usage?.outputTokens ?? 0) > 0;
  if (billed) return;
  throw new UpstreamRateLimitError(
    "Upstream returned an empty turn (agy exhausted its retries or hit its quota).",
  );
}
