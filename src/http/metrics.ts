import type { RouteType } from "../types/canonical.js";

/**
 * @purpose In-process counters proving the economic effect of session reuse (route mix and
 *   full-price vs cached prompt tokens) without any external dependency or exporter.
 * @rationale "Proven" must mean a number the operator can read back, not a design claim. Counters
 *   are plain integers incremented on the request hot path, so the cost is a `Map` write per request.
 * @invariants Monotonic except when `reset()` is called; bounded key cardinality (`reason` is a
 *   closed set); `snapshot()` never exposes mutable internal state.
 */

export type ResumeFailureReason =
  | "timeout"
  | "not_found"
  | "no_capability"
  | "lease_lost"
  | "error"
  | "disabled";

const RESUME_FAILURE_REASONS: readonly ResumeFailureReason[] = [
  "timeout",
  "not_found",
  "no_capability",
  "lease_lost",
  "error",
  "disabled",
];

export interface MetricsSnapshot {
  route_total: Record<RouteType, number>;
  session_resume_attempts_total: number;
  session_resume_failures_total: Record<ResumeFailureReason, number>;
  session_resume_success_total: number;
  prompt_tokens_total: { full: number; cached: number };
  completion_tokens_total: number;
  session_index_entries: number;
  session_index_bytes: number;
}

/**
 * @purpose Map a thrown resume error onto the closed failure-reason set so `/metrics` never grows
 *   unbounded key cardinality.
 * @param err Error thrown by `AgyWorker.resumeSession`.
 * @returns The bucket the failure belongs to.
 */
export function classifyResumeFailure(err: unknown): ResumeFailureReason {
  const code = (err as { code?: number } | null)?.code;
  if (code === -32002) return "not_found";
  const msg = err instanceof Error ? err.message : String(err);
  if (/timed out/i.test(msg)) return "timeout";
  return "error";
}

export class MetricsRegistry {
  private readonly routeTotal: Record<RouteType, number> = {
    tool_resume: 0,
    warm_hit: 0,
    session_resume: 0,
    cold_fallback: 0,
  };
  private readonly resumeFailures: Record<ResumeFailureReason, number> = {
    timeout: 0,
    not_found: 0,
    no_capability: 0,
    lease_lost: 0,
    error: 0,
    disabled: 0,
  };
  private resumeAttempts = 0;
  private resumeSuccess = 0;
  private promptTokensFull = 0;
  private promptTokensCached = 0;
  private completionTokens = 0;

  /** @purpose Count one completed request per route. */
  public recordRoute(route: RouteType): void {
    this.routeTotal[route] += 1;
  }

  /** @purpose Count a resume attempt and, if it did not produce a usable session, why. */
  public recordResumeAttempt(): void {
    this.resumeAttempts += 1;
  }

  public recordResumeSuccess(): void {
    this.resumeSuccess += 1;
  }

  public recordResumeFailure(reason: ResumeFailureReason): void {
    if (RESUME_FAILURE_REASONS.includes(reason)) this.resumeFailures[reason] += 1;
  }

  /**
   * @purpose Accumulate token usage exactly as reported upstream (no synthesis).
   * @param full Uncached input tokens (billed at full input price).
   * @param cached Provider-cached read tokens.
   * @param completion Output tokens.
   */
  public recordUsage(full: number, cached: number, completion: number): void {
    this.promptTokensFull += full;
    this.promptTokensCached += cached;
    this.completionTokens += completion;
  }

  /**
   * @purpose Immutable snapshot for `/metrics` and tests.
   * @param index Live session-index gauge.
   */
  public snapshot(index: { sessions: number; bytes: number }): MetricsSnapshot {
    return {
      route_total: { ...this.routeTotal },
      session_resume_attempts_total: this.resumeAttempts,
      session_resume_failures_total: { ...this.resumeFailures },
      session_resume_success_total: this.resumeSuccess,
      prompt_tokens_total: { full: this.promptTokensFull, cached: this.promptTokensCached },
      completion_tokens_total: this.completionTokens,
      session_index_entries: index.sessions,
      session_index_bytes: index.bytes,
    };
  }
}
