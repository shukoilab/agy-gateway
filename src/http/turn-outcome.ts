import { UpstreamRateLimitError } from "../acp/worker.js";
import type { AcpUsagePayload } from "./streaming/sse-writer.js";

/**
 * @purpose Reject a turn that produced no output and reported no billed usage.
 * @rationale Verified on `agy` 1.5.23/1.5.25: when the upstream returns `RESOURCE_EXHAUSTED`, the
 *   ACP server retries 8 times and then resolves `session/prompt` with `stopReason: "end_turn"`,
 *   no chunks and no `usage`. Without this check the gateway answered HTTP 200 with 0 tokens,
 *   which made clients treat a quota failure as a successful empty answer and retry forever.
 * @param input Accumulated turn output and the ACP usage payload (if any).
 * @throws UpstreamRateLimitError when the turn is empty and carries no billed tokens.
 * @invariants A turn that billed any token is never rejected, even if it returned no visible text.
 */
export function assertUpstreamProducedOutput(input: {
  toolCallCount: number;
  contentChars: number;
  thoughtChars: number;
  usage?: AcpUsagePayload | null;
}): void {
  if (input.toolCallCount > 0 || input.contentChars > 0 || input.thoughtChars > 0) return;
  const billed =
    (input.usage?.inputTokens ?? 0) + (input.usage?.cachedReadTokens ?? 0) > 0 ||
    (input.usage?.outputTokens ?? 0) > 0;
  if (billed) return;
  throw new UpstreamRateLimitError(
    "Upstream returned an empty turn (agy exhausted its retries or hit its quota).",
  );
}
