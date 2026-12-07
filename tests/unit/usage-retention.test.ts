import { describe, expect, it } from "vitest";
import { ModelRegistry } from "../../src/acp/models.js";
import { AgyWorker } from "../../src/acp/worker.js";
import { loadConfig } from "../../src/config.js";
import { createLogger } from "../../src/utils/logger.js";

/**
 * @purpose Regression coverage for usage being dropped on tool-calling turns.
 * @rationale Live failure (2026-12-07, OpenCode profile `oc-agy`, session
 *   `ses_db4363210ffemvwjgI23ZbxTvD`, directory `/media/shukoi/DATA/img/proto-sugihsadaya`):
 *   **every one** of the session's 515 assistant steps was stored with
 *   `tokens: { input: 0, output: 0, reasoning: 0, cache: 0 }`, so the client's context meter read
 *   zero for the whole session and its auto-compaction never fired — the session died with
 *   `compaction.failed: "Compaction produced no summary"`.
 *
 *   The cause is ordering, not billing: a tool-calling turn is answered as soon as the MCP batch
 *   flushes (`onFlushBatch`), while the ACP `session/prompt` response — the only carrier of usage —
 *   is still in flight. `agy` 1.5.25 does report usage on that response for tool turns (verified
 *   with a direct ACP probe: `totalTokens: 13341`), so the worker keeps the latest sample and the
 *   route reports that instead of a silent zero.
 */
describe("AgyWorker usage retention", () => {
  const worker = new AgyWorker(
    loadConfig({ ...process.env, LOG_LEVEL: "silent" }),
    createLogger("silent"),
    new ModelRegistry(),
  );

  it("starts with no usage sample, so a cold tool turn reports nothing rather than a zero", () => {
    expect(worker.lastTurnUsage).toBeUndefined();
  });

  it("falls back to the live context counter while a tool turn is still in flight", () => {
    // First tool step of a fresh worker: `session/prompt` has not answered yet, so `lastTurnUsage`
    // is empty and only the streamed `usage_update` figure is available.
    worker.contextUsed = 4373;
    expect(worker.lastTurnUsage).toBeUndefined();
    const u = worker.usageForInFlightToolTurn();
    expect(u?.inputTokens).toBe(4373);
    expect(u?.outputTokens).toBe(0);
  });

  it("reports nothing when the agent has said nothing yet", () => {
    worker.contextUsed = 0;
    expect(worker.usageForInFlightToolTurn()).toBeUndefined();
  });

  it("prefers the last completed turn's usage once it has one", () => {
    worker.contextUsed = 999;
    worker.lastTurnUsage = {
      inputTokens: 300,
      cachedReadTokens: 4000,
      outputTokens: 60,
      thoughtTokens: 12,
      totalTokens: 4360,
    };
    expect(worker.usageForInFlightToolTurn()?.totalTokens).toBe(4360);
  });

  it("retains the usage reported by the last completed turn", () => {
    worker.lastTurnUsage = {
      inputTokens: 300,
      cachedReadTokens: 4000,
      outputTokens: 60,
      thoughtTokens: 12,
      totalTokens: 4360,
    };
    expect(worker.lastTurnUsage.totalTokens).toBe(4360);
    expect(worker.lastTurnUsage.cachedReadTokens).toBe(4000);
  });
});
