import { chmod, mkdir } from "node:fs/promises";
import type { Logger } from "pino";
import { SessionIndex, type StoredSession } from "../canonical/session-index.js";
import type { GatewayConfig } from "../config.js";
import type { ReverseMcpBridge } from "../mcp/bridge.js";
import type { ModelRegistry } from "./models.js";
import { AgyWorker } from "./worker.js";

/**
 * @purpose Two-Tier Worker Pool managing Tier-1 Standby (`initialize`-complete) and Tier-2 Active (`IDLE` / `SUSPENDED_ON_TOOL`) `AgyWorker` instances.
 * @rationale Eliminates ~288ms initialize overhead on Cold Fallback and ~4.13s total handshake on Warm Hits, while bounding total subprocesses to MAX_TOTAL_WORKERS. Also owns the resume index so every destruction path invalidates it in one place.
 * @invariants Total live workers <= MAX_TOTAL_WORKERS; atomic acquisition prevents concurrent requests from claiming the same IDLE worker; a session id is owned by at most one worker.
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
  private readonly sessionIndex: SessionIndex;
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
    this.sessionIndex = new SessionIndex(config, logger);
  }

  /** @purpose Live resume index (read by `/metrics` and tests). */
  public getSessionIndex(): SessionIndex {
    return this.sessionIndex;
  }

  /** @purpose `true` when the operator enabled reuse and this worker's agent advertises resume. */
  public canResume(worker: AgyWorker): boolean {
    return this.config.SESSION_REUSE_ENABLED && worker.resumeSupported;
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
    // The live worker now owns its session id exclusively; a concurrent request must not be able to
    // claim the same sid through the resume index (two processes on one sid corrupts shared state).
    if (worker.sessionId) this.sessionIndex.remove(worker.sessionId);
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
   * @purpose Destroy a worker, drop it from the pool/warm indices, and clean up its MCP bridge.
   * @param opts.keepResumable Keep the worker's ACP session in the resume index after teardown.
   *   `session/close` does not delete server-side state (verified against `agy` 1.5.21), so a cleanly
   *   committed session survives its worker and can be resumed later. Only pass this for clean
   *   idle reaps; a dirty/aborted/compacted session must be dropped so no stale prefix is resumed.
   */
  public async destroyWorker(
    worker: AgyWorker,
    opts: { keepResumable?: boolean } = {},
  ): Promise<void> {
    if (worker.committedHash) {
      this.activeByHash.delete(worker.committedHash);
    }
    if (worker.sessionId && !opts.keepResumable) {
      this.sessionIndex.remove(worker.sessionId);
    }
    this.allWorkers.delete(worker.id);
    this.bridge.unregisterWorker(worker.id);
    await worker.destroy();
  }

  /**
   * @purpose Claim a suspended worker whose history is provably a prefix of the incoming request.
   * @param bucketKey Conversation bucket (`configHash:firstFingerprint`).
   * @param fingerprints Per-message fingerprints of the incoming request.
   * @returns The claimed stored session, or `null` when no strict prefix exists.
   * @invariants Atomic: `SessionIndex.take()` removes the entry, so two requests cannot both win.
   */
  public async claimResumableSession(
    bucketKey: string,
    fingerprints: string[],
    useMcp: boolean,
  ): Promise<StoredSession | null> {
    if (!this.config.SESSION_REUSE_ENABLED) return null;
    const claimed = this.sessionIndex.peek(bucketKey, fingerprints, useMcp);
    if (!claimed) return null;

    // A committed session lives in both `activeByHash` and the resume index. Resuming it detaches it
    // from the warm worker first: two processes driving one sid corrupts shared on-disk state, so the
    // stale holder is destroyed before the claimer takes ownership.
    const stale: AgyWorker[] = [];
    for (const [hash, worker] of this.activeByHash) {
      if (worker.sessionId === claimed.sessionId) {
        this.activeByHash.delete(hash);
        worker.committedHash = null;
        stale.push(worker);
      }
    }

    const taken = this.sessionIndex.take(bucketKey, fingerprints, useMcp);
    if (!taken) return null;
    await Promise.allSettled(stale.map((w) => this.destroyWorker(w)));
    return taken;
  }

  /**
   * @purpose Cheap pre-check so a request only claims a worker when a session will actually resume.
   */
  public hasResumableSession(bucketKey: string, fingerprints: string[], useMcp: boolean): boolean {
    if (!this.config.SESSION_REUSE_ENABLED) return false;
    return this.sessionIndex.peek(bucketKey, fingerprints, useMcp) !== null;
  }

  /**
   * @purpose Re-register a session after a completed turn (same sid, longer fingerprint array).
   * @param bucketKey Conversation bucket.
   * @param sessionId ACP session id.
   * @param fingerprints Post-turn fingerprint array (`request fingerprints + assistant message`).
   * @param meta Model, thought level, and reverse-MCP binding the session is valid for.
   */
  public registerResumableSession(
    bucketKey: string,
    sessionId: string,
    fingerprints: string[],
    meta: { model: string; thoughtLevel: string; useMcp: boolean },
  ): void {
    if (!this.config.SESSION_REUSE_ENABLED) return;
    this.sessionIndex.register(bucketKey, {
      sessionId,
      model: meta.model,
      thoughtLevel: meta.thoughtLevel,
      useMcp: meta.useMcp,
      fingerprints,
      bytes: 0,
      lastUsedAt: Date.now(),
    });
  }

  /** @purpose Drop a session from the resume index (compaction invalidates upstream context). */
  public forgetResumableSession(sessionId: string | null): void {
    if (sessionId) this.sessionIndex.remove(sessionId);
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
    await this.destroyWorker(oldest, { keepResumable: true });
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
      // Clean idle session: keep its ACP session resumable after the process is gone.
      await this.destroyWorker(w, { keepResumable: true });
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
