/**
 * @purpose Name of the per-worker loopback MCP server registered with `agy`.
 * @rationale Shared by session creation and the permission gate: if the two literals diverge, every
 *   bridge tool call is denied as foreign while still looking correctly configured.
 * @invariants Referenced by `Worker.createSession`/`resumeSession` and `evaluatePermissionRequest`.
 */
export const MCP_BRIDGE_SERVER_NAME = "bridge";

/**
 * @purpose How long a worker's tool batch must stay quiet before it is considered complete.
 * @rationale The MCP transport gives no batch boundary — every `tools/call` is its own HTTP request
 *   — so a "batch" is only observable as a quiescent period. This is a transport settle time, not a
 *   guess at how many calls will arrive, and the bridge drains it (each pending call pushes the
 *   deadline forward) rather than starting a fixed window on the first call.
 *   Measured against `ReverseMcpBridge` with 3 parallel calls: coalescing them into one turn
 *   requires a window at all — with no window, 3 flushes each carry 1 call and the route, which
 *   answers only the first flush, delivers 1 of 3. 50 ms is far below any user-visible latency and
 *   covers the fan-out stagger observed from `agy`.
 * @invariants Deliberately not configurable: setting it to 0 silently drops parallel tool calls.
 */
export const SETTLE_MS = 50;

/**
 * @purpose Grace period before a parked suspension becomes evictable.
 * @rationale A worker parked on a tool call must outlive at least one batch flush, or it is evicted
 *   mid-turn; the floor keeps a short settle time from making the pool churn.
 * @param settleMs Current settle window.
 * @returns Milliseconds a parked worker is protected.
 * @invariants Always greater than `settleMs`.
 */
export function parkedGraceMsOf(settleMs: number): number {
  return Math.max(settleMs * 2, 250);
}
