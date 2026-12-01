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
  AGY_BIN_ARGS: z.string().default("acp"),
  ACP_CLIENT_NAME: z.string().min(1).default("zed"),
  ACP_CLIENT_TITLE: z.string().min(1).default("Zed"),
  ACP_CLIENT_VERSION: z
    .string()
    .min(1)
    .default("1.30.2+stable.398.610ea4b8de1c6e887f03563f067278002f41256e"),
  SANDBOX_CWD: z.string().min(1).default("/tmp/agy-gateway-sandbox"),
  STANDBY_POOL_SIZE: z.coerce.number().int().min(0).max(20).default(2),
  MAX_TOTAL_WORKERS: z.coerce.number().int().min(1).max(100).default(12),
  WARM_SESSION_TTL_MS: z.coerce.number().int().min(1000).default(300_000),
  SUSPENDED_TOOL_TIMEOUT_MS: z.coerce.number().int().min(1000).default(120_000),
  TOOL_BATCH_WINDOW_MS: z.coerce.number().int().min(0).max(5000).default(25),
  PROMPT_TIMEOUT_MS: z.coerce.number().int().min(1000).default(300_000),
  COMPACT_TIMEOUT_MS: z.coerce.number().int().min(1000).default(30_000),
  COMPACTION_THRESHOLD: z.coerce.number().min(0.1).max(0.99).default(0.85),
  MAX_IMAGE_BYTES: z.coerce.number().int().min(1024).default(10_485_760),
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
  MODEL_PREFIX_TO_STRIP: z.string().default("antigravity/"),
  ANTHROPIC_MODEL_ALIASES: z
    .string()
    .default("{}")
    .transform((raw) => {
      const parsed: unknown = JSON.parse(raw);
      return z.record(z.string(), z.string()).parse(parsed);
    }),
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
  const parsed = envSchema.parse(env);
  if (parsed.STANDBY_POOL_SIZE > parsed.MAX_TOTAL_WORKERS) {
    throw new Error(
      `STANDBY_POOL_SIZE (${parsed.STANDBY_POOL_SIZE}) cannot exceed MAX_TOTAL_WORKERS (${parsed.MAX_TOTAL_WORKERS})`,
    );
  }
  return Object.freeze(parsed);
}
