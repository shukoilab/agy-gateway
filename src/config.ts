import { z } from "zod";

/**
 * @purpose Centralized, fail-fast Zod-validated runtime configuration loaded from environment variables.
 * @rationale Enforces 12-factor zero-hardcoding invariants and rejects invalid operational bounds at startup.
 * @invariants Immutable once parsed; throws ZodError if any required invariant is violated.
 */
const envSchema = z
  .object({
    HOST: z.string().min(1).default("127.0.0.1"),
    PORT: z.coerce.number().int().min(1).max(65535).default(8787),
    GATEWAY_API_KEY: z.string().default(""),
    AGY_BIN_PATH: z.string().min(1).default("agy"),
    AGY_BIN_ARGS: z.string().default("acp"),
    AGY_PROFILE_DIR: z.string().default("~/.agy-gateway/profile"),
    AGY_PROFILE_AGENT: z.string().min(1).default("zed"),
    AGY_HTTP_PROXY: z
      .string()
      .default("")
      .refine((v) => v === "" || URL.canParse(v), { message: "must be an http(s) URL or empty" }),
    AGY_NO_PROXY: z.string().default("127.0.0.1,localhost"),
    ACP_CLIENT_NAME: z.string().min(1).default("zed"),
    ACP_CLIENT_TITLE: z.string().min(1).default("Zed"),
    ACP_CLIENT_VERSION: z
      .string()
      .min(1)
      .default("1.30.2+stable.398.610ea4b8de1c6e887f03563f067278002f41256e"),
    SANDBOX_CWD: z.string().min(1).default("/tmp/agy-gateway-sandbox"),
    STANDBY_POOL_SIZE: z.coerce.number().int().min(0).max(20).default(2),
    MAX_TOTAL_WORKERS: z.coerce.number().int().min(1).max(100).default(12),
    WARM_SESSION_TTL_MS: z.coerce.number().int().min(1000).default(900_000),
    SUSPENDED_TOOL_TIMEOUT_MS: z.coerce.number().int().min(1000).default(300_000),
    /**
     * How long a worker may HOLD ITS POOL SLOT while parked in `SUSPENDED_ON_TOOL` after its turn
     * was already answered with `finish_reason: "tool_calls"`.
     * @rationale `SUSPENDED_TOOL_TIMEOUT_MS` is the MCP client's patience (long, so Route 1 can
     *   wait for a slow tool); it cannot also bound how long the slot is held, or one abandoned
     *   session starves the whole pool (verified live: `MAX_TOTAL_WORKERS=2` with
     *   `suspended: 2` answered `503` to every request for 50 minutes). This second bound is
     *   deliberately shorter and independent.
     */
    SUSPENDED_SLOT_TTL_MS: z.coerce.number().int().min(1000).default(120_000),
    TOOL_BATCH_WINDOW_MS: z.coerce.number().int().min(0).max(5000).default(25),
    PROMPT_TIMEOUT_MS: z.coerce.number().int().min(1000).default(600_000),
    COMPACT_TIMEOUT_MS: z.coerce.number().int().min(1000).default(60_000),
    COMPACTION_THRESHOLD: z.coerce.number().min(0.1).max(0.99).default(0.85),
    MAX_IMAGE_BYTES: z.coerce.number().int().min(1024).default(10_485_760),
    MAX_REQUEST_BODY_BYTES: z.coerce.number().int().min(1024).default(52_428_800),
    SESSION_CLOSE_TIMEOUT_MS: z.coerce.number().int().min(100).default(1000),
    WORKER_SIGKILL_GRACE_MS: z.coerce.number().int().min(100).default(2000),
    IMAGE_FETCH_TIMEOUT_MS: z.coerce.number().int().min(500).default(10_000),
    ALLOW_PRIVATE_IMAGE_URLS: z
      .enum(["true", "false"])
      .default("false")
      .transform((v) => v === "true"),
    EXPOSE_DEBUG_HEADERS: z
      .enum(["true", "false"])
      .default("true")
      .transform((v) => v === "true"),
    DEFAULT_THOUGHT_LEVEL: z.enum(["low", "medium", "high", "xhigh"]).default("medium"),
    /**
     * Withdraw tools from a summarisation/compaction turn that asks the model not to use them.
     * @rationale Some clients (OpenCode's `/compact`) send a compaction prompt that literally says
     *   "Do not continue the task or call tools" while still attaching their full tool set. On a
     *   long tool-heavy history the model follows the dominant pattern and answers with a tool
     *   call, so the client reports `Compaction produced no summary` (verified: 1,039-message
     *   session, `finish_reason: "tool_calls"`, 0 output tokens). Withdrawing the tools makes it
     *   deterministic: the same payload then returns a real summary (`finish: "stop"`, 1,218
     *   chars) because `agy` has nothing to call.
     * @invariants Only fires when the trailing instruction both asks for a summary and forbids tool
     *   use; an explicit `tool_choice` from the caller always wins.
     */
    SUMMARIZE_WITHOUT_TOOLS: z
      .enum(["true", "false"])
      .default("true")
      .transform((v) => v === "true"),
    MODEL_PREFIX_TO_STRIP: z.string().default("antigravity/"),
    MODELS_DEV_CATALOG_ENABLED: z
      .enum(["true", "false"])
      .default("true")
      .transform((v) => v === "true"),
    MODELS_DEV_CATALOG_URL: z.string().url().default("https://models.dev/api.json?type=all"),
    MODELS_DEV_CATALOG_TIMEOUT_MS: z.coerce.number().int().min(500).default(5000),
    MODELS_DEV_CATALOG_TTL_MS: z.coerce.number().int().min(1000).default(3_600_000),
    ANTHROPIC_MODEL_ALIASES: z
      .string()
      .default("{}")
      .transform((raw) => {
        const parsed: unknown = JSON.parse(raw);
        return z.record(z.string(), z.string()).parse(parsed);
      }),
    SESSION_REUSE_ENABLED: z
      .enum(["true", "false"])
      .default("true")
      .transform((v) => v === "true"),
    SESSION_RESUME_TIMEOUT_MS: z.coerce.number().int().min(500).default(5000),
    SESSION_INDEX_MAX_ENTRIES: z.coerce.number().int().min(1).max(1024).default(64),
    SESSION_INDEX_MAX_BYTES: z.coerce.number().int().min(65536).default(8_388_608),
    SESSION_RESUME_MIN_DELTA_MESSAGES: z.coerce.number().int().min(0).max(64).default(1),
    EXPOSE_METRICS_ENDPOINT: z
      .enum(["true", "false"])
      .default("true")
      .transform((v) => v === "true"),
    LOG_LEVEL: z
      .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
      .default("info"),
  })
  .superRefine((val, ctx) => {
    if (val.STANDBY_POOL_SIZE > val.MAX_TOTAL_WORKERS) {
      ctx.addIssue({
        code: "custom",
        path: ["STANDBY_POOL_SIZE"],
        message: `STANDBY_POOL_SIZE (${val.STANDBY_POOL_SIZE}) cannot exceed MAX_TOTAL_WORKERS (${val.MAX_TOTAL_WORKERS})`,
      });
    }
  });

export type GatewayConfig = z.infer<typeof envSchema>;

/**
 * @purpose Parse and validate process environment variables into a typed GatewayConfig.
 * @param env Optional environment record (defaults to process.env).
 * @returns Validated GatewayConfig object.
 * @throws ZodError when any environment variable violates schema constraints.
 * @invariants Pure function over input record; O(1) time and space.
 */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): GatewayConfig {
  return Object.freeze(envSchema.parse(env));
}
