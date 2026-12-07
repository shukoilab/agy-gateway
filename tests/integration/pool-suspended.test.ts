import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { ModelRegistry } from "../../src/acp/models.js";
import { WorkerPool } from "../../src/acp/pool.js";
import { type GatewayConfig, loadConfig } from "../../src/config.js";
import { ReverseMcpBridge } from "../../src/mcp/bridge.js";
import { SETTLE_MS } from "../../src/mcp/protocol.js";
import { createLogger } from "../../src/utils/logger.js";

/**
 * @purpose Regression coverage for workers orphaned in `SUSPENDED_ON_TOOL`.
 * @rationale Live failure (2026-12-06 21:26 WIB, OpenCode session `ses_db4631114f…`, directory
 *   `/media/shukoi/DATA/img/proto-sugihsadaya/hr-ai`): the session ended with
 *   `503 {"code":"server_overloaded","message":"Worker pool saturated; retry later"}` while
 *   `agy usage` reported the 5-hour quota 100 % free. `healthz` showed
 *   `total: 2, standby: 0, idle: 0, suspended: 2` against `MAX_TOTAL_WORKERS=2`: both workers
 *   were parked awaiting tool results their callers never sent back. `evictLruIdle()` and
 *   `reapExpiredIdle()` only considered `IDLE`, so once every slot was suspended the pool could
 *   never admit another claim — a permanent outage only a restart cleared.
 */
describe("Pool recovers workers stuck awaiting a tool result", () => {
  const fakeAgyPath = resolve(process.cwd(), "tests/integration/fake-agy.ts");
  const tsxBin = resolve(process.cwd(), "node_modules/.bin/tsx");
  const config: GatewayConfig = loadConfig({
    ...process.env,
    HOST: "127.0.0.1",
    AGY_BIN_PATH: tsxBin,
    AGY_BIN_ARGS: fakeAgyPath,
    STANDBY_POOL_SIZE: "0",
    MAX_TOTAL_WORKERS: "2",
    SUSPENDED_SLOT_TTL_MS: "1000",
    LOG_LEVEL: "silent",
  });

  /** Each case gets its own pool so a parked worker from one cannot leak into the next. */
  async function withPool(run: (pool: WorkerPool) => Promise<void>): Promise<void> {
    const pool = new WorkerPool(
      config,
      createLogger("silent"),
      new ModelRegistry(),
      new ReverseMcpBridge(),
    );
    await pool.start();
    try {
      await run(pool);
    } finally {
      await pool.shutdown();
    }
  }

  /** Park N workers exactly as a `finish_reason: "tool_calls"` response leaves them. */
  async function parkSuspended(pool: WorkerPool, count: number): Promise<void> {
    for (let i = 0; i < count; i += 1) {
      const worker = await pool.claimStandbyOrSpawn();
      worker.state = "SUSPENDED_ON_TOOL";
      worker.lastUsedAt = Date.now();
    }
  }

  it("admits a new claim by reaping an expired suspension instead of failing forever", async () => {
    await withPool(async (pool) => {
      await parkSuspended(pool, config.MAX_TOTAL_WORKERS);
      expect(pool.getStats().suspended).toBe(config.MAX_TOTAL_WORKERS);

      // Every slot is parked: before the fix this threw PoolOverloadedError immediately and kept
      // doing so until a restart.
      await new Promise((r) => setTimeout(r, config.SUSPENDED_SLOT_TTL_MS + 100));

      const worker = await pool.claimStandbyOrSpawn();
      expect(worker.state).toBe("GENERATING");
      expect(pool.getStats().total).toBeLessThanOrEqual(config.MAX_TOTAL_WORKERS);
    });
  }, 30_000);

  it("still admits a claim when EVERY slot is parked, instead of refusing it", async () => {
    // Live failure (2026-12-07, OpenCode session ses_db4363210ffemvwjgI23ZbxTvD): a tool-heavy
    // session parks a worker on every step, so with `MAX_TOTAL_WORKERS=2` both slots sat in
    // `SUSPENDED_ON_TOOL` and every later request — including the summary request that would
    // shrink the session — got `503 server_overloaded` for the whole 120 s slot TTL.
    await withPool(async (pool) => {
      await parkSuspended(pool, config.MAX_TOTAL_WORKERS);
      expect(pool.getStats().suspended).toBe(config.MAX_TOTAL_WORKERS);

      // Past the batching grace, but far inside SUSPENDED_SLOT_TTL_MS: an older parked turn must
      // be given up so the pool can serve the request in front of it.
      await new Promise((r) => setTimeout(r, SETTLE_MS * 2 + 400));

      const worker = await pool.claimStandbyOrSpawn();
      expect(worker.state).toBe("GENERATING");
      expect(pool.getStats().total).toBeLessThanOrEqual(config.MAX_TOTAL_WORKERS);
    });
  }, 30_000);

  it("never evicts a worker that is actively generating", async () => {
    await withPool(async (pool) => {
      for (let i = 0; i < config.MAX_TOTAL_WORKERS; i += 1) {
        const w = await pool.claimStandbyOrSpawn();
        w.state = "GENERATING";
      }
      // In-flight work is never sacrificed, however full the pool is.
      await expect(pool.claimStandbyOrSpawn()).rejects.toThrow(/saturated|overload/i);
      expect(pool.getStats().busy).toBe(config.MAX_TOTAL_WORKERS);
    });
  }, 30_000);
});
