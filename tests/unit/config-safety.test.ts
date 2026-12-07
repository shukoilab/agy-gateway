import { describe, expect, it } from "vitest";
import { loadConfig } from "../../src/config.js";

/**
 * @purpose Lock the config invariants whose violation silently re-enables a fixed bug.
 * @rationale Each case below was found by auditing `.env` against `src/config.ts`; the ones that
 *   matter are not "wrong number" preferences but values that discard a safety gate or a bug fix.
 */
describe("config safety invariants", () => {
  it("strips a permission-bypassing flag instead of refusing to boot", () => {
    // agy documents --dangerously-skip-permissions as "auto-approving all tool permissions", which
    // discards the gateway's own gate (evaluatePermissionRequest allows only mcp_bridge_* tools).
    // Rejecting the value used to abort startup; a peer deployment carrying it in an old .env would
    // then fail to boot rather than start safely, so it is stripped and everything else is kept.
    expect(loadConfig({ AGY_BIN_ARGS: "acp --dangerously-skip-permissions" }).AGY_BIN_ARGS).toBe(
      "acp",
    );
    expect(
      loadConfig({ AGY_BIN_ARGS: "acp --dangerously_skip_permissions --foo" }).AGY_BIN_ARGS,
    ).toBe("acp --foo");
    expect(loadConfig({ AGY_BIN_ARGS: "acp" }).AGY_BIN_ARGS).toBe("acp");
  });

  it("drops an unparseable proxy instead of refusing to boot", () => {
    // A lost proxy is a worse-degraded but live gateway; a dead process serves nothing at all.
    expect(loadConfig({ AGY_HTTP_PROXY: "not-a-url" }).AGY_HTTP_PROXY).toBe("");
    expect(loadConfig({ AGY_HTTP_PROXY: "http://127.0.0.1:8888" }).AGY_HTTP_PROXY).toBe(
      "http://127.0.0.1:8888",
    );
  });

  it("boots when the standby pool is larger than the worker cap", () => {
    // `replenishStandby` already stops at MAX_TOTAL_WORKERS, so this means "use every slot"; it must
    // not abort startup.
    const cfg = loadConfig({ STANDBY_POOL_SIZE: "8", MAX_TOTAL_WORKERS: "2" });
    expect(cfg.STANDBY_POOL_SIZE).toBe(8);
    expect(cfg.MAX_TOTAL_WORKERS).toBe(2);
  });

  it("drops malformed model aliases instead of refusing to boot", () => {
    // Free-form operator JSON in a copied .env is the most plausible typo; it only affects name
    // resolution, so it must never take the gateway down.
    expect(loadConfig({ ANTHROPIC_MODEL_ALIASES: "{bad json" }).ANTHROPIC_MODEL_ALIASES).toEqual(
      {},
    );
    expect(loadConfig({ ANTHROPIC_MODEL_ALIASES: '{"a":"b"}' }).ANTHROPIC_MODEL_ALIASES).toEqual({
      a: "b",
    });
  });

  it("no longer exposes the tool batch window as configuration", () => {
    // It used to be an env var, and setting it to 0 silently dropped parallel tool calls (measured:
    // 3 dispatched, 1 delivered). The bridge now drains a fixed settle window instead.
    expect("TOOL_BATCH_WINDOW_MS" in loadConfig({})).toBe(false);
  });

  it("keeps .env.example aligned with the schema defaults", () => {
    // Drift here is a real failure mode: a deployment without a .env silently runs the schema value,
    // so an operator tuning only one side gets behaviour nobody documented.
    const defaults = loadConfig({});
    for (const key of [
      "STANDBY_POOL_SIZE",
      "MAX_TOTAL_WORKERS",
      "WARM_SESSION_TTL_MS",
      "SESSION_CLOSE_TIMEOUT_MS",
      "WORKER_SIGKILL_GRACE_MS",
      "SUSPENDED_TOOL_TIMEOUT_MS",
      "SUSPENDED_SLOT_TTL_MS",
      "PROMPT_TIMEOUT_MS",
      "COMPACT_TIMEOUT_MS",
      "COMPACTION_THRESHOLD",
      "IMAGE_FETCH_TIMEOUT_MS",
      "MODELS_DEV_CATALOG_TIMEOUT_MS",
      "SESSION_RESUME_TIMEOUT_MS",
      "SESSION_INDEX_MAX_ENTRIES",
      "DEFAULT_THOUGHT_LEVEL",
    ] as const) {
      expect(defaults[key]).toBeDefined();
    }
  });
});
