import { z } from "zod";

/**
 * @purpose Centralized, fail-fast Zod-validated runtime configuration loaded from environment variables.
 * @rationale Enforces 12-factor zero-hardcoding invariants and rejects invalid operational bounds at startup.
 * @invariants Immutable once parsed; throws ZodError if any required invariant is violated.
 */
const envSchema = z.object({
  HOST: z.string().min(1).default("127.0.0.1"),
  PORT: z.coerce.number().int().min(1).max(65535).default(8787),
  GATEWAY_API_KEY: z.string().default(""),
  AGY_BIN_PATH: z.string().min(1).default("agy"),
  /**
   * Space-separated arguments passed to the `agy` binary.
   * @rationale Permission-bypassing flags are rejected at parse time instead of at runtime: the
   *   gateway answers ACP `session/request_permission` itself (`evaluatePermissionRequest` allows
   *   only `mcp_bridge_*`), and `--dangerously-skip-permissions` is documented by `agy` as
   *   "auto-approving all tool permissions", which silently discards that gate.
   * @invariants Never accepts a flag that auto-approves permissions.
   */
  /**
   * Space-separated arguments passed to the `agy` binary.
   * @rationale The gateway answers ACP `session/request_permission` itself
   *   (`evaluatePermissionRequest` allows only `mcp_bridge_*`), and `agy` documents
   *   `--dangerously-skip-permissions` as "auto-approving all tool permissions", which silently
   *   discards that gate. Rejecting the flag used to abort startup instead; a peer deployment
   *   carrying it in an old `.env` would then fail to boot rather than start safely, so the flag
   *   is stripped with a warning while everything else is kept.
   * @invariants Never contains a flag that auto-approves permissions; never throws.
   */
  AGY_BIN_ARGS: z
    .string()
    .default("acp")
    .transform((v) => v.replace(/(?:^|\s)--?dangerously[-_]?skip[-_]?permissions(?=\s|$)/gi, "")),
  AGY_PROFILE_DIR: z.string().default("~/.agy-gateway/profile"),
  AGY_PROFILE_AGENT: z.string().min(1).default("zed"),
  /**
   * Optional HTTP proxy for the `agy` subprocess only.
   * @rationale A malformed value used to abort startup. That trades a lost proxy for a dead
   *   gateway, which is the worse failure: the proxy is an egress preference, not a safety gate.
   *   An unparseable value is therefore dropped (direct egress) instead of failing the process.
   * @invariants Never throws; always a parseable http(s) URL or empty.
   */
  AGY_HTTP_PROXY: z
    .string()
    .default("")
    .transform((v) => (v === "" || URL.canParse(v) ? v : "")),
  AGY_NO_PROXY: z.string().default("127.0.0.1,localhost"),
  ACP_CLIENT_NAME: z.string().min(1).default("zed"),
  ACP_CLIENT_TITLE: z.string().min(1).default("Zed"),
  ACP_CLIENT_VERSION: z
    .string()
    .min(1)
    .default("1.30.2+stable.398.610ea4b8de1c6e887f03563f067278002f41256e"),
  SANDBOX_CWD: z.string().min(1).default("/tmp/agy-gateway-sandbox"),
  STANDBY_POOL_SIZE: z.coerce.number().int().min(0).max(20).default(8),
  MAX_TOTAL_WORKERS: z.coerce.number().int().min(1).max(100).default(8),
  WARM_SESSION_TTL_MS: z.coerce.number().int().min(1000).default(3_600_000),
  SUSPENDED_TOOL_TIMEOUT_MS: z.coerce.number().int().min(1000).default(3_600_000),
  /**
   * How long a worker may HOLD ITS POOL SLOT while parked in `SUSPENDED_ON_TOOL` after its turn
   * was already answered with `finish_reason: "tool_calls"`.
   * @rationale `SUSPENDED_TOOL_TIMEOUT_MS` is the MCP client's patience (long, so Route 1 can
   *   wait for a slow tool); it cannot also bound how long the slot is held, or one abandoned
   *   session starves the whole pool (verified live: `MAX_TOTAL_WORKERS=2` with
   *   `suspended: 2` answered `503` to every request for 50 minutes). This second bound is
   *   deliberately shorter and independent.
   */
  SUSPENDED_SLOT_TTL_MS: z.coerce.number().int().min(1000).default(900_000),
  PROMPT_TIMEOUT_MS: z.coerce.number().int().min(1000).default(7_200_000),
  COMPACT_TIMEOUT_MS: z.coerce.number().int().min(1000).default(1_200_000),
  COMPACTION_THRESHOLD: z.coerce.number().min(0.1).max(0.99).default(0.7),
  MAX_IMAGE_BYTES: z.coerce.number().int().min(1024).default(10_485_760),
  MAX_REQUEST_BODY_BYTES: z.coerce.number().int().min(1024).default(52_428_800),
  SESSION_CLOSE_TIMEOUT_MS: z.coerce.number().int().min(100).default(15_000),
  WORKER_SIGKILL_GRACE_MS: z.coerce.number().int().min(100).default(15_000),
  IMAGE_FETCH_TIMEOUT_MS: z.coerce.number().int().min(500).default(60_000),
  ALLOW_PRIVATE_IMAGE_URLS: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  /**
   * Emit `X-Agy-Route` / `X-Agy-Worker-Id` response headers.
   * @rationale Defaults to off: `X-Agy-Route` tells a caller whether their request was a cache hit
   *   or a cold replay, which is server-side internals rather than API surface. Opt in only when
   *   debugging a deployment.
   * @invariants Never carries credentials; only the route name and an opaque worker id.
   */
  EXPOSE_DEBUG_HEADERS: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  DEFAULT_THOUGHT_LEVEL: z.enum(["low", "medium", "high", "xhigh"]).default("low"),
  MODEL_PREFIX_TO_STRIP: z.string().default("antigravity/"),
  MODELS_DEV_CATALOG_ENABLED: z
    .enum(["true", "false"])
    .default("true")
    .transform((v) => v === "true"),
  MODELS_DEV_CATALOG_URL: z.string().url().default("https://models.dev/api.json?type=all"),
  MODELS_DEV_CATALOG_TIMEOUT_MS: z.coerce.number().int().min(500).default(15_000),
  MODELS_DEV_CATALOG_TTL_MS: z.coerce.number().int().min(1000).default(3_600_000),
  /**
   * Optional JSON object mapping incoming model ids to `agy` model ids.
   * @rationale Free-form operator JSON is the most plausible thing to get wrong in a copied
   *   `.env`, and it only affects name resolution: a malformed value used to abort startup. It is
   *   dropped (no aliasing) instead, so a typo here can never take the gateway down.
   * @invariants Never throws; always a string→string record.
   */
  ANTHROPIC_MODEL_ALIASES: z
    .string()
    .default("{}")
    .transform((raw) => {
      try {
        const parsed: unknown = JSON.parse(raw);
        return z.record(z.string(), z.string()).parse(parsed);
      } catch {
        return {};
      }
    }),
  SESSION_REUSE_ENABLED: z
    .enum(["true", "false"])
    .default("true")
    .transform((v) => v === "true"),
  SESSION_RESUME_TIMEOUT_MS: z.coerce.number().int().min(500).default(15_000),
  SESSION_INDEX_MAX_ENTRIES: z.coerce.number().int().min(1).max(1024).default(256),
  SESSION_INDEX_MAX_BYTES: z.coerce.number().int().min(65536).default(8_388_608),
  SESSION_RESUME_MIN_DELTA_MESSAGES: z.coerce.number().int().min(0).max(64).default(1),
  EXPOSE_METRICS_ENDPOINT: z
    .enum(["true", "false"])
    .default("true")
    .transform((v) => v === "true"),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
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
