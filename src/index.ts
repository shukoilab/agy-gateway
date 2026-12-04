#!/usr/bin/env node
import { ModelsDevCatalog } from "./acp/catalog.js";
import { ModelRegistry } from "./acp/models.js";
import { WorkerPool } from "./acp/pool.js";
import { ensureAgentProfile, resolveProfileDir } from "./acp/profile.js";
import { loadConfig } from "./config.js";
import { MetricsRegistry } from "./http/metrics.js";
import { GatewayHttpServer } from "./http/server.js";
import { ReverseMcpBridge } from "./mcp/bridge.js";
import { LoopbackMcpServer } from "./mcp/server.js";
import { createLogger } from "./utils/logger.js";

/**
 * @purpose Application entrypoint: loads validated config, starts Loopback MCP, WorkerPool, HTTP server, and registers graceful shutdown.
 * @rationale Ensures deterministic startup order and zombie-free teardown on SIGINT/SIGTERM.
 */
async function main(): Promise<void> {
  const config = loadConfig();
  const logger = createLogger(config.LOG_LEVEL);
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
