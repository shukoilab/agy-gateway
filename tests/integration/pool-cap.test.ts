import { resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ModelRegistry } from "../../src/acp/models.js";
import { WorkerPool } from "../../src/acp/pool.js";
import { loadConfig } from "../../src/config.js";
import { ReverseMcpBridge } from "../../src/mcp/bridge.js";
import { createLogger } from "../../src/utils/logger.js";

/**
 * @purpose Regression coverage for the worker-pool hard cap under concurrent claims.
 * @rationale Live failure (2026-12-06 00:2x WIB): 20 simultaneous requests produced 18 live
 *   `agy acp` children against `MAX_TOTAL_WORKERS=12`. `destroyWorker()` removes a worker from the
 *   pool before its process exits, so concurrent claims could each observe the same freed slot and
 *   spawn replacements. Capacity decisions are now serialized by `acquireSlotLock()`.
 */
describe("Worker pool hard cap under concurrency", () => {
  const fakeAgyPath = resolve(process.cwd(), "tests/integration/fake-agy.ts");
  const tsxBin = resolve(process.cwd(), "node_modules/.bin/tsx");

  const config = loadConfig({
    ...process.env,
    HOST: "127.0.0.1",
    AGY_BIN_PATH: tsxBin,
    AGY_BIN_ARGS: fakeAgyPath,
    STANDBY_POOL_SIZE: "0",
    MAX_TOTAL_WORKERS: "3",
    TOOL_BATCH_WINDOW_MS: "0",
    LOG_LEVEL: "silent",
    FAKE_AGY_INIT_DELAY_MS: "120",
  });

  const logger = createLogger("silent");
  const modelRegistry = new ModelRegistry();
  const bridge = new ReverseMcpBridge();
  const pool = new WorkerPool(config, logger, modelRegistry, bridge);

  beforeAll(async () => {
    await pool.start();
  });

  afterAll(async () => {
    await pool.shutdown();
  });

  it("never exceeds MAX_TOTAL_WORKERS across repeated concurrent claim waves", async () => {
    // Wave 1 fills the pool and leaves the workers IDLE, so wave 2 must evict before spawning.
    const first = await Promise.allSettled(
      Array.from({ length: config.MAX_TOTAL_WORKERS }, () => pool.claimStandbyOrSpawn()),
    );
    for (const r of first) {
      if (r.status === "fulfilled") r.value.state = "IDLE";
    }
    expect(pool.getStats().total).toBeLessThanOrEqual(config.MAX_TOTAL_WORKERS);

    // Wave 2 races eviction and spawning far past the cap.
    const second = await Promise.allSettled(
      Array.from({ length: 10 }, () => pool.claimStandbyOrSpawn()),
    );
    const granted = second.filter((r) => r.status === "fulfilled").length;

    expect(pool.getStats().total).toBeLessThanOrEqual(config.MAX_TOTAL_WORKERS);
    expect(granted).toBeGreaterThan(0);
    expect(granted).toBeLessThanOrEqual(config.MAX_TOTAL_WORKERS);
  }, 60_000);
});
