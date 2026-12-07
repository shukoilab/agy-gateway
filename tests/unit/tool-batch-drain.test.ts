import { describe, expect, it } from "vitest";
import { ReverseMcpBridge } from "../../src/mcp/bridge.js";
import { parkedGraceMsOf, SETTLE_MS } from "../../src/mcp/protocol.js";

/**
 * @purpose Lock the batch-drain behaviour that decides whether parallel tool calls survive.
 * @rationale Live defect class: the route answers the FIRST flush of a turn and drops every later
 *   one (`settled = true` in `handleChatCompletions`), so tool calls that are not coalesced are
 *   silently lost. Measured before the drain existed: 3 parallel calls with no window produced 3
 *   flushes carrying 1 call each and delivered 1 of 3; a fixed 25 ms window still split a fan-out
 *   staggered 20 ms apart and delivered 2 of 3. The window used to be `TOOL_BATCH_WINDOW_MS`, an
 *   env var, so a deployment could set it to 0 and drop two thirds of every parallel tool turn.
 */
const tools = [
  { type: "function" as const, function: { name: "mcp_bridge_x", parameters: { type: "object" } } },
];

/** Mirrors the route: the first flush settles the turn, later flushes are discarded. */
function coalesce(staggerMs: number, n = 3) {
  const bridge = new ReverseMcpBridge(() => {});
  bridge.registerWorker("w1", "s1", tools, { parallelToolCalls: true, suspendedTimeoutMs: 8_000 });
  let settled = false;
  const delivered: string[] = [];
  let flushes = 0;
  bridge.setTurnCallbacks(
    "w1",
    (calls) => {
      flushes += 1;
      if (settled) return;
      settled = true;
      delivered.push(...calls.map((c) => c.id));
    },
    () => {},
  );
  // Fire and forget: these promises only settle once the batch flushes, so awaiting them here
  // would deadlock against the very timer under test.
  for (let i = 0; i < n; i++) bridge.suspendToolCall("w1", "mcp_bridge_x", {}).catch(() => {});
  return { staggerMs, delivered, flushes: () => flushes };
}

describe("tool batch drain", () => {
  it("coalesces a simultaneous parallel fan-out into one turn", async () => {
    const run = coalesce(0);
    await new Promise((r) => setTimeout(r, SETTLE_MS + 50));
    expect(run.flushes()).toBe(1);
    expect(run.delivered).toHaveLength(3);
  });

  it("still coalesces a fan-out staggered up to the settle window", async () => {
    // This is the case a fixed 25 ms window failed: it flushed the first call alone, the route
    // settled, and the two later calls were discarded.
    const bridge = new ReverseMcpBridge(() => {});
    bridge.registerWorker("w1", "s1", tools, {
      parallelToolCalls: true,
      suspendedTimeoutMs: 8_000,
    });
    let settled = false;
    const delivered: string[] = [];
    bridge.setTurnCallbacks(
      "w1",
      (calls) => {
        if (settled) return;
        settled = true;
        delivered.push(...calls.map((c) => c.id));
      },
      () => {},
    );
    for (let i = 0; i < 3; i++) {
      if (i > 0) await new Promise((r) => setTimeout(r, Math.floor(SETTLE_MS / 2)));
      bridge.suspendToolCall("w1", "mcp_bridge_x", {}).catch(() => {});
    }
    await new Promise((r) => setTimeout(r, SETTLE_MS + 100));
    expect(delivered).toHaveLength(3);
  });

  it("flushes immediately when the caller disables parallel tool calls", async () => {
    const bridge = new ReverseMcpBridge(() => {});
    bridge.registerWorker("w1", "s1", tools, {
      parallelToolCalls: false,
      suspendedTimeoutMs: 8_000,
    });
    let flushes = 0;
    bridge.setTurnCallbacks(
      "w1",
      () => (flushes += 1),
      () => {},
    );
    bridge.suspendToolCall("w1", "mcp_bridge_x", {}).catch(() => {});
    // A sequential client gets its turn without waiting for any settle window.
    expect(flushes).toBe(1);
  });

  it("protects a parked worker for longer than the settle window", () => {
    expect(parkedGraceMsOf(SETTLE_MS)).toBeGreaterThan(SETTLE_MS);
    // The floor keeps a tiny settle window from making the pool churn.
    expect(parkedGraceMsOf(1)).toBe(250);
  });
});
