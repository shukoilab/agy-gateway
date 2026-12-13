#!/usr/bin/env node
import { resolve } from "node:path";
import dotenv from "dotenv";

/**
 * Load `.env` explicitly, under any interpreter.
 * @rationale Bun autoloads `.env` while Node does not, and the project had no `dotenv` at all.
 *   Verified live: `node dist/index.js` fell back to schema defaults (`PORT=8787`,
 *   `LOG_LEVEL=info`) while `bun dist/index.js` honoured the file (`PORT=8182`). Worse, an ignored
 *   `GATEWAY_API_KEY` leaves `if (config.GATEWAY_API_KEY)` false, which disables authentication
 *   silently — so "works, but ignored the file" was a security regression, not a cosmetic one.
 *   `override: true` is deliberate (verified against `dotenv@18.0.10` types: `DotenvConfigOptions`
 *   defaults to first-wins, i.e. the same trap Bun has): the file is the operator's intent, so it
 *   must win over a stale variable a process manager restored from an old dump (`LOG_LEVEL=debug`
 *   from PM2's dump while the file said `error`). `quiet` suppresses dotenv's version banner.
 * @invariants Never throws (a missing `.env` is normal and defaults apply); must run before
 *   `loadConfig()` so the schema validates the file's values.
 */
dotenv.config({ path: resolve(process.cwd(), ".env"), override: true, quiet: true });

import { ModelsDevCatalog } from "./acp/catalog.js";
import { ModelRegistry } from "./acp/models.js";
import { WorkerPool } from "./acp/pool.js";
import { ensureAgentProfile, resolveProfileDir } from "./acp/profile.js";
import { loadConfig } from "./config.js";
import { findEnvShadowing } from "./env-audit.js";
import { MetricsRegistry } from "./http/metrics.js";
import { GatewayHttpServer } from "./http/server.js";
import { ReverseMcpBridge } from "./mcp/bridge.js";
import { LoopbackMcpServer } from "./mcp/server.js";
import { warmupTokenCount } from "./usage/token-count.js";
import { createLogger } from "./utils/logger.js";

/**
 * @purpose Application entrypoint: loads validated config, starts Loopback MCP, WorkerPool, HTTP server, and registers graceful shutdown.
 * @rationale Ensures deterministic startup order and zombie-free teardown on SIGINT/SIGTERM.
 */
async function main(): Promise<void> {
  const config = loadConfig();
  const logger = createLogger(config.LOG_LEVEL);
  // Load the `gemma3` tokenizer in the background: local usage counting awaits it per request.
  void warmupTokenCount();
  // `.env` wins over the ambient environment (`override: true`), so a variable exported on purpose
  // would be ignored silently. Report the overridden values once at startup.
  const overridden = findEnvShadowing(resolve(process.cwd(), ".env"), process.env);
  if (overridden.length > 0) {
    logger.warn(
      { overridden },
      "ambient environment values were overridden by `.env` (the file is authoritative)",
    );
  }
  const modelRegistry = new ModelRegistry();
  const catalog = new ModelsDevCatalog(config, logger);
  modelRegistry.setCatalog(catalog);
  const bridge = new ReverseMcpBridge();
  const mcpServer = new LoopbackMcpServer(bridge, logger);
  const pool = new WorkerPool(config, logger, modelRegistry, bridge);
  const metrics = new MetricsRegistry();
  const httpServer = new GatewayHttpServer({
    config,
    logger,
    pool,
    bridge,
    mcpServer,
    modelRegistry,
    metrics,
  });

  await mcpServer.start();
  // Profile must exist before the first worker spawns: `agy --agent <unknown>` silently falls back
  // to its full default prompt, which would re-add the ~12k tokens this profile exists to remove.
  const profileDir = resolveProfileDir(config.AGY_PROFILE_DIR);
  if (profileDir) {
    const created = await ensureAgentProfile(profileDir, config.AGY_PROFILE_AGENT);
    logger.info(
      { profileDir, agent: config.AGY_PROFILE_AGENT, created },
      created ? "agy profile bootstrapped" : "agy profile ready",
    );
  }
  await Promise.all([
    pool.start(),
    catalog.warmup().then(() => modelRegistry.enrichAllFromCatalog()),
  ]);
  await httpServer.start();

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, "Shutting down agy-gateway...");
    catalog.close();
    await httpServer.stop();
    await pool.shutdown();
    await mcpServer.stop();
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

main().catch((err) => {
  console.error("Fatal startup error:", err);
  process.exit(1);
});
