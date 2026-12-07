import { chmod, mkdir } from "node:fs/promises";
import type { Logger } from "pino";
import { SessionIndex, type StoredSession } from "../canonical/session-index.js";
import type { GatewayConfig } from "../config.js";
import type { ReverseMcpBridge } from "../mcp/bridge.js";
import { parkedGraceMsOf, SETTLE_MS } from "../mcp/protocol.js";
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

/**
 * @purpose Whether prefix-proof session reuse is available for this configuration.
 * @rationale Shared by the claim, pre-check, and register paths so the three can never disagree.
 */
function canReuseSession(config: GatewayConfig): boolean {
  return config.SESSION_REUSE_ENABLED;
}

export class WorkerPool {
  private readonly config: GatewayConfig;
  private readonly logger: Logger;
  private readonly modelRegistry: ModelRegistry;
  private readonly bridge: ReverseMcpBridge;

  private readonly standby: AgyWorker[] = [];
  private readonly initializingStandby = new Set<Promise<void>>();
  private readonly allWorkers = new Map<string, AgyWorker>();
  private readonly sessionIndex: SessionIndex;
  private reaperTimer: NodeJS.Timeout | null = null;
  private shuttingDown = false;
  private modelsProbed = false;
  /**
   * Claims that have reserved a slot but not yet finished `initialize()`.
   * @invariants Counted against `MAX_TOTAL_WORKERS` so concurrent claims cannot oversubscribe while
   *   they are suspended on spawn/eviction awaits (verified live: 20 parallel requests produced 18
   *   live `agy` children against a bound of 12 before this counter existed).
   */
  private pendingSpawns = 0;
  /** Tail of the capacity-decision lock queue; see `acquireSlotLock()`. */
  private slotLock: Promise<void> = Promise.resolve();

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
    return canReuseSession(this.config) && worker.resumeSupported;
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
    if (worker.sessionId && !opts.keepResumable) {
      this.sessionIndex.remove(worker.sessionId);
    } else if (worker.sessionId) {
      // Session survives the process: demote it to resume-only instead of discarding it.
      this.sessionIndex.detachWorker(worker.sessionId);
    }
    this.allWorkers.delete(worker.id);
    this.bridge.unregisterWorker(worker.id);
    await worker.destroy();
  }

  /**
   * @purpose Claim a pre-initialized Tier-1 Standby worker or spawn one on-demand (Route 3).
   * @throws PoolOverloadedError if MAX_TOTAL_WORKERS is reached and no IDLE worker can be evicted.
   */
  public async claimStandbyOrSpawn(): Promise<AgyWorker> {
    if (this.shuttingDown) {
      throw new PoolOverloadedError("Gateway is shutting down");
    }

    // Serialize the check-evict-reserve region. `destroyWorker()` drops a worker from `allWorkers`
    // before its process is gone, so concurrent claims would otherwise each observe free capacity
    // for the same dying worker and overshoot MAX_TOTAL_WORKERS (verified live: 20 parallel requests
    // produced 18 `agy` children against a bound of 12).
    const release = await this.acquireSlotLock();
    let reserved = false;
    try {
      while (this.standby.length > 0) {
        const w = this.standby.shift();
        if (w && w.state === "STANDBY") {
          w.state = "GENERATING";
          this.replenishStandby();
          release();
          return w;
        }
      }

      if (this.allWorkers.size + this.pendingSpawns >= this.config.MAX_TOTAL_WORKERS) {
        const evicted = await this.evictLruIdle();
        if (!evicted) {
          throw new PoolOverloadedError();
        }
      }

      const worker = new AgyWorker(this.config, this.logger, this.modelRegistry);
      this.allWorkers.set(worker.id, worker);
      this.pendingSpawns += 1;
      reserved = true;
      release();
      try {
        await worker.initialize();
        worker.state = "GENERATING";
        this.replenishStandby();
        return worker;
      } catch (err) {
        await this.destroyWorker(worker);
        throw err;
      } finally {
        this.pendingSpawns -= 1;
      }
    } finally {
      if (!reserved) release();
    }
  }

  /**
   * @purpose Serialize pool capacity decisions across concurrent claims.
   * @invariants At most one claim is inside the check-evict-reserve region at a time; the returned
   *   release function is idempotent so both the early-return and error paths can call it.
   */
  private async acquireSlotLock(): Promise<() => void> {
    let release!: () => void;
    const next = new Promise<void>((resolve) => {
      release = resolve;
    });
    const previous = this.slotLock;
    this.slotLock = next;
    await previous;
    let done = false;
    return () => {
      if (done) return;
      done = true;
      release();
    };
  }

  /**
   * @purpose Atomically claim the session whose history is provably a prefix of the incoming request.
   * @rationale Replaces the exact-hash warm map: an exact match could only ever be found when the
   *   client echoed verbatim what we streamed, so any re-render (anchors, trimming) silently turned
   *   every follow-up turn into a cold replay. Prefix proof accepts a live worker in place (no
   *   handshake) and a torn-down session via `session/resume`, so both reuse routes share one index.
   * @param bucketKey Conversation bucket (`configHash:firstFingerprint`).
   * @param fingerprints Per-message fingerprints of the incoming request.
   * @param useMcp Whether the incoming request needs the reverse-MCP bridge.
   * @param requireDelta `true` enforces `SESSION_RESUME_MIN_DELTA_MESSAGES` (session replay), `false`
   *   accepts the live worker's own head (same conversation continuing in place).
   * @returns The claimed entry plus its live worker when still running, or `null` on no strict prefix.
   * @invariants Atomic: `SessionIndex.take()` removes the entry, so two requests cannot both win.
   */
  public claimReusableSession(
    bucketKey: string,
    fingerprints: string[],
    useMcp: boolean,
    requireDelta: boolean,
    systemLines: string[],
  ): { stored: StoredSession; liveWorker: AgyWorker | null } | null {
    if (!canReuseSession(this.config)) return null;
    const peeked = this.sessionIndex.peek(
      bucketKey,
      fingerprints,
      useMcp,
      requireDelta,
      systemLines,
    );
    if (!peeked) return null;

    const liveWorker = peeked.workerId ? (this.allWorkers.get(peeked.workerId) ?? null) : null;
    if (peeked.workerId && !liveWorker) {
      // Index outlived its worker lookup (partial teardown): drop it rather than hand out a dead ref.
      this.sessionIndex.remove(peeked.sessionId);
      return null;
    }

    const taken = this.sessionIndex.take(
      bucketKey,
      fingerprints,
      useMcp,
      requireDelta,
      systemLines,
    );
    if (!taken) return null;
    taken.workerId = liveWorker ? liveWorker.id : null;
    return { stored: taken, liveWorker };
  }

  /**
   * @purpose Cheap pre-check so a request only claims a worker when a session will actually be reused.
   */
  public hasReusableSession(
    bucketKey: string,
    fingerprints: string[],
    useMcp: boolean,
    requireDelta: boolean,
    systemLines: string[],
  ): boolean {
    if (!canReuseSession(this.config)) return false;
    return (
      this.sessionIndex.peek(bucketKey, fingerprints, useMcp, requireDelta, systemLines) !== null
    );
  }

  /**
   * @purpose Re-index a session after a turn (same sid, longer fingerprint array, same owner).
   * @param bucketKey Conversation bucket.
   * @param sessionId ACP session id.
   * @param fingerprints Post-turn fingerprint array (`request fingerprints + assistant message`).
   * @param meta Model, thought level, reverse-MCP binding, and the owning live worker id.
   */
  public registerReusableSession(
    bucketKey: string,
    sessionId: string,
    fingerprints: string[],
    meta: {
      model: string;
      thoughtLevel: string;
      useMcp: boolean;
      workerId: string | null;
      systemLines: string[];
    },
  ): void {
    if (!canReuseSession(this.config)) return;
    this.sessionIndex.register(bucketKey, {
      sessionId,
      workerId: meta.workerId,
      model: meta.model,
      thoughtLevel: meta.thoughtLevel,
      useMcp: meta.useMcp,
      systemLines: meta.systemLines,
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
      this.allWorkers.size + this.pendingSpawns < this.config.MAX_TOTAL_WORKERS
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

  /**
   * @purpose Evict the least-recently-used idle worker, keeping its session resumable.
   */
  /**
   * @purpose Free one pool slot so a new claim can be admitted.
   * @rationale An IDLE worker is cheap to lose, so it goes first. When every slot is parked in
   *   `SUSPENDED_ON_TOOL` — a client that answers `finish_reason: "tool_calls"` and walks away does
   *   this on EVERY step of a tool-heavy session — refusing the new request is the wrong answer:
   *   verified live, two such workers against `MAX_TOTAL_WORKERS=2` made `healthz` report
   *   `suspended: 2` and every later request `503 server_overloaded` until the 120 s slot TTL
   *   elapsed, which starved the client's own compaction of the very session that needed it.
   *   A parked suspension older than the batch window is therefore evictable immediately; ending
   *   the older turn costs no data because the client already received its `tool_calls` response,
   *   and its ACP session is deliberately NOT kept resumable (it is mid tool call).
   * @returns `true` when a slot was freed, `false` when nothing may be evicted.
   * @invariants Never evicts a `GENERATING`/`COMPACTING` worker; a suspension younger than the
   *   batch window is left alone so a genuinely live tool call can still be answered.
   */
  private async evictLruIdle(): Promise<boolean> {
    const now = Date.now();
    const parkedGraceMs = parkedGraceMsOf(SETTLE_MS);
    let oldest: AgyWorker | null = null;
    for (const w of this.allWorkers.values()) {
      const evictable =
        w.state === "IDLE" ||
        (w.state === "SUSPENDED_ON_TOOL" &&
          now - w.lastUsedAt > Math.min(parkedGraceMs, this.config.SUSPENDED_SLOT_TTL_MS));
      if (evictable && (!oldest || w.lastUsedAt < oldest.lastUsedAt)) {
        oldest = w;
      }
    }
    if (!oldest) return false;
    const wasIdle = oldest.state === "IDLE";
    oldest.state = "DESTROYING";
    await this.destroyWorker(oldest, { keepResumable: wasIdle });
    return true;
  }

  private async reapExpiredIdle(): Promise<void> {
    const now = Date.now();
    const expired: AgyWorker[] = [];
    for (const w of this.allWorkers.values()) {
      const idleExpired =
        w.state === "IDLE" && now - w.lastUsedAt > this.config.WARM_SESSION_TTL_MS;
      // A suspended worker whose caller never returned a tool result would otherwise hold its
      // slot forever (see `evictLruIdle`). Its session is unusable for reuse — the model is mid
      // tool call — so it is torn down without being kept resumable.
      const suspendedExpired =
        w.state === "SUSPENDED_ON_TOOL" && now - w.lastUsedAt > this.config.SUSPENDED_SLOT_TTL_MS;
      if (idleExpired || suspendedExpired) expired.push(w);
    }
    for (const w of expired) {
      if (w.state === "DESTROYING") continue;
      const wasIdle = w.state === "IDLE";
      w.state = "DESTROYING";
      // Clean idle session: keep its ACP session resumable after the process is gone.
      await this.destroyWorker(w, { keepResumable: wasIdle });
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
