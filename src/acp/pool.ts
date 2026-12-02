import { chmod, mkdir } from "node:fs/promises";
import type { Logger } from "pino";
import type { GatewayConfig } from "../config.js";
import type { ReverseMcpBridge } from "../mcp/bridge.js";
import type { ModelRegistry } from "./models.js";
import { AgyWorker } from "./worker.js";

/**
 * @purpose Two-Tier Worker Pool managing Tier-1 Standby (`initialize`-complete) and Tier-2 Active (`IDLE` / `SUSPENDED_ON_TOOL`) `AgyWorker` instances.
 * @rationale Eliminates ~288ms initialize overhead on Cold Fallback and ~4.13s total handshake on Warm Hits, while bounding total subprocesses to MAX_TOTAL_WORKERS.
 * @invariants Total live workers <= MAX_TOTAL_WORKERS; atomic acquisition prevents concurrent requests from claiming the same IDLE worker.
 */

export class PoolOverloadedError extends Error {
  public readonly statusCode = 503;
  public readonly code = "server_overloaded";

  constructor(message = "Worker pool saturated; retry later") {
    super(message);
    this.name = "PoolOverloadedError";
  }
}

export class WorkerPool {
  private readonly config: GatewayConfig;
  private readonly logger: Logger;
  private readonly modelRegistry: ModelRegistry;
  private readonly bridge: ReverseMcpBridge;

  private readonly standby: AgyWorker[] = [];
  private readonly initializingStandby = new Set<Promise<void>>();
  private readonly allWorkers = new Map<string, AgyWorker>();
  private readonly activeByHash = new Map<string, AgyWorker>();
  private reaperTimer: NodeJS.Timeout | null = null;
  private shuttingDown = false;
  private modelsProbed = false;

  constructor(
    config: GatewayConfig,
    logger: Logger,
    modelRegistry: ModelRegistry,
    bridge: ReverseMcpBridge,
  ) {
    this.config = config;
    this.logger = logger;
    this.modelRegistry = modelRegistry;
    this.bridge = bridge;
  }

  public async start(): Promise<void> {
    await mkdir(this.config.SANDBOX_CWD, { recursive: true, mode: 0o555 });
    try {
      await chmod(this.config.SANDBOX_CWD, 0o555);
    } catch {
      // Best-effort read-only enforcement on sandbox directory
    }
    this.replenishStandby();
    if (this.initializingStandby.size > 0) {
      let timer: NodeJS.Timeout | undefined;
      await Promise.race([
        Promise.allSettled([...this.initializingStandby]),
        new Promise<void>((resolve) => {
          timer = setTimeout(resolve, this.config.MODELS_DEV_CATALOG_TIMEOUT_MS);
          timer.unref();
        }),
      ]);
      if (timer) clearTimeout(timer);
    }
    this.reaperTimer = setInterval(() => {
      void this.reapExpiredIdle();
    }, 30_000);
    this.reaperTimer.unref();
  }

  public getStats(): {
    total: number;
    standby: number;
    idle: number;
    busy: number;
    suspended: number;
  } {
    let idle = 0;
    let busy = 0;
    let suspended = 0;
    for (const w of this.allWorkers.values()) {
      if (w.state === "IDLE") idle++;
      else if (w.state === "SUSPENDED_ON_TOOL") suspended++;
      else if (w.state === "GENERATING" || w.state === "COMPACTING") busy++;
    }
    return {
      total: this.allWorkers.size,
      standby: this.standby.length,
      idle,
      busy,
      suspended,
    };
  }

  public getWorker(workerId: string): AgyWorker | undefined {
    return this.allWorkers.get(workerId);
  }

  /**
   * @purpose Atomically acquire an IDLE Tier-2 worker matching `parentHash` (Route 2).
   */
  public acquireWarmWorker(parentHash: string): AgyWorker | null {
    const worker = this.activeByHash.get(parentHash);
    if (worker?.state !== "IDLE") {
      return null;
    }
    this.activeByHash.delete(parentHash);
    worker.state = "GENERATING";
    worker.lastUsedAt = Date.now();
    return worker;
  }

  /**
   * @purpose Register or re-index a worker in Tier-2 Active Pool under its `committedHash`.
   */
  public promoteToIdle(worker: AgyWorker, committedHash: string): void {
    if (this.shuttingDown || worker.state === "DESTROYING" || worker.state === "TERMINATED") {
      return;
    }
    if (worker.committedHash) {
      this.activeByHash.delete(worker.committedHash);
    }
    worker.committedHash = committedHash;
    worker.state = "IDLE";
    worker.lastUsedAt = Date.now();
    this.activeByHash.set(committedHash, worker);
  }

  /**
   * @purpose Claim a pre-initialized Tier-1 Standby worker or spawn one on-demand (Route 3).
   * @throws PoolOverloadedError if MAX_TOTAL_WORKERS is reached and no IDLE worker can be evicted.
   */
  public async claimStandbyOrSpawn(): Promise<AgyWorker> {
    if (this.shuttingDown) {
      throw new PoolOverloadedError("Gateway is shutting down");
    }

    while (this.standby.length > 0) {
      const w = this.standby.shift();
      if (w && w.state === "STANDBY") {
        w.state = "GENERATING";
        this.replenishStandby();
        return w;
      }
    }

    if (this.allWorkers.size >= this.config.MAX_TOTAL_WORKERS) {
      const evicted = await this.evictLruIdle();
      if (!evicted) {
        throw new PoolOverloadedError();
      }
    }

    const worker = new AgyWorker(this.config, this.logger, this.modelRegistry);
    this.allWorkers.set(worker.id, worker);
    try {
      await worker.initialize();
      worker.state = "GENERATING";
      this.replenishStandby();
      return worker;
    } catch (err) {
      await this.destroyWorker(worker);
      throw err;
    }
  }

  /**
   * @purpose Destroy a worker, remove it from all indices, and clean up its MCP bridge.
   */
  public async destroyWorker(worker: AgyWorker): Promise<void> {
    if (worker.committedHash) {
      this.activeByHash.delete(worker.committedHash);
    }
    this.allWorkers.delete(worker.id);
    this.bridge.unregisterWorker(worker.id);
    await worker.destroy();
  }

  private replenishStandby(): void {
    if (this.shuttingDown) return;
    while (
      this.standby.length + this.initializingStandby.size < this.config.STANDBY_POOL_SIZE &&
      this.allWorkers.size < this.config.MAX_TOTAL_WORKERS
    ) {
      const worker = new AgyWorker(this.config, this.logger, this.modelRegistry);
      this.allWorkers.set(worker.id, worker);
      const shouldProbe = !this.modelsProbed;
      if (shouldProbe) {
        this.modelsProbed = true;
      }
      const initPromise = worker
        .initialize()
        .then(async () => {
          if (this.shuttingDown || worker.state !== "STANDBY") {
            if (shouldProbe) this.modelsProbed = false;
            await this.destroyWorker(worker);
            return;
          }
          if (shouldProbe) {
            await worker.probeConfigOptions();
          }
          if (!this.shuttingDown && worker.state === "STANDBY") {
            this.standby.push(worker);
          } else {
            await this.destroyWorker(worker);
          }
        })
        .catch((err) => {
          if (shouldProbe) this.modelsProbed = false;
          this.logger.warn({ err, workerId: worker.id }, "Standby worker initialization failed");
          void this.destroyWorker(worker);
        })
        .finally(() => {
          this.initializingStandby.delete(initPromise);
        });
      this.initializingStandby.add(initPromise);
    }
  }

  private async evictLruIdle(): Promise<boolean> {
    let oldest: AgyWorker | null = null;
    for (const w of this.activeByHash.values()) {
      if (w.state === "IDLE" && (!oldest || w.lastUsedAt < oldest.lastUsedAt)) {
        oldest = w;
      }
    }
    if (!oldest) return false;
    if (oldest.committedHash) {
      this.activeByHash.delete(oldest.committedHash);
    }
    oldest.state = "DESTROYING";
    await this.destroyWorker(oldest);
    return true;
  }

  private async reapExpiredIdle(): Promise<void> {
    const now = Date.now();
    const expired: AgyWorker[] = [];
    for (const w of this.activeByHash.values()) {
      if (w.state === "IDLE" && now - w.lastUsedAt > this.config.WARM_SESSION_TTL_MS) {
        if (w.committedHash) {
          this.activeByHash.delete(w.committedHash);
        }
        w.state = "DESTROYING";
        expired.push(w);
      }
    }
    for (const w of expired) {
      await this.destroyWorker(w);
    }
  }

  public async shutdown(): Promise<void> {
    this.shuttingDown = true;
    if (this.reaperTimer) {
      clearInterval(this.reaperTimer);
      this.reaperTimer = null;
    }
    await Promise.allSettled([...this.initializingStandby]);
    const workers = Array.from(this.allWorkers.values());
    await Promise.allSettled(workers.map((w) => this.destroyWorker(w)));
  }
}
