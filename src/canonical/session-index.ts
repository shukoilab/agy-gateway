import type { Logger } from "pino";
import type { GatewayConfig } from "../config.js";

/**
 * @purpose Bounded index of resumable ACP sessions, keyed by a per-conversation bucket, proving
 *   that a stored conversation is a strict prefix of the incoming request before allowing resume.
 * @rationale Replaces the all-or-nothing `parentHash` identity test on the resume path: a single
 *   character change anywhere in history used to force a full cold transcript replay (paid at
 *   full input-token price). Prefix proof degrades gracefully to cold replay on any mismatch.
 * @invariants `take()` is atomic and destroys the returned entry (single owner per sessionId);
 *   entry count and fingerprint bytes never exceed `SESSION_INDEX_MAX_ENTRIES` /
 *   `SESSION_INDEX_MAX_BYTES`; every removal path also drops the worker's hash registry entry.
 */

export interface StoredSession {
  sessionId: string;
  /**
   * Live worker currently driving this session, or `null` once its process is gone. A live worker
   * can answer the next turn in place (no resume handshake); a dead one needs `session/resume`.
   */
  workerId: string | null;
  model: string;
  thoughtLevel: string;
  /**
   * Whether the stored session is bound to a reverse-MCP bridge. A session resumed without the MCP
   * server it was created with cannot execute tools, so a tool-scope change invalidates the entry.
   */
  useMcp: boolean;
  /** `fingerprints[i]` = SHA-256 of canonical message `i`. */
  fingerprints: string[];
  bytes: number;
  lastUsedAt: number;
}

interface BucketEntry {
  /** Entries grouped by history length so `take()` scans at most `distinct lengths` candidates. */
  byLength: Map<number, StoredSession>;
}

export interface SessionIndexStats {
  sessions: number;
  bytes: number;
}

function sessionBytes(entry: StoredSession): number {
  // 64 hex chars per fingerprint + ~64 bytes of fixed bookkeeping per session.
  return entry.fingerprints.length * 64 + 64;
}

/**
 * @purpose Determine whether `stored` is a prefix of `incoming` (element-wise, exactly).
 * @param stored Fingerprints recorded when the session last advanced.
 * @param incoming Fingerprints of the current request.
 * @returns `true` only when every stored fingerprint matches at the same index.
 * @invariants O(min(stored, incoming)); never mutates inputs.
 */
function isPrefixOf(stored: string[], incoming: string[]): boolean {
  if (stored.length === 0 || stored.length > incoming.length) return false;
  for (let i = 0; i < stored.length; i++) {
    if (stored[i] !== incoming[i]) return false;
  }
  return true;
}

export class SessionIndex {
  private readonly config: GatewayConfig;
  private readonly logger: Logger;
  private readonly buckets = new Map<string, BucketEntry>();
  private readonly bySessionId = new Map<string, StoredSession>();
  private readonly bucketOf = new Map<string, string>();
  private totalBytes = 0;

  constructor(config: GatewayConfig, logger: Logger) {
    this.config = config;
    this.logger = logger;
  }

  /**
   * @purpose Bucket key identifying one logical conversation: first-message identity + config.
   * @param configHash Request config hash (already excludes message bodies).
   * @param fingerprints Per-message fingerprints of the incoming request.
   * @returns Stable bucket key, or `null` when the request has no messages.
   */
  public static bucketKey(configHash: string, fingerprints: string[]): string | null {
    if (fingerprints.length === 0) return null;
    return `${configHash}:${fingerprints[0]}`;
  }

  /**
   * @purpose Register (or re-point) a session as the resumable head for its bucket.
   * @param bucketKey Key from `bucketKey()`.
   * @param entry Stored session with the post-turn fingerprint array.
   * @invariants Evicts LRU entries first; never exceeds configured bounds.
   */
  public register(bucketKey: string, entry: StoredSession): void {
    this.remove(entry.sessionId);
    entry.bytes = sessionBytes(entry);
    while (
      (this.bySessionId.size >= this.config.SESSION_INDEX_MAX_ENTRIES ||
        this.totalBytes + entry.bytes > this.config.SESSION_INDEX_MAX_BYTES) &&
      this.bySessionId.size > 0
    ) {
      const victim = this.oldestEntry();
      if (!victim) break;
      this.remove(victim.sessionId);
    }
    if (this.totalBytes + entry.bytes > this.config.SESSION_INDEX_MAX_BYTES) {
      this.logger.debug(
        { bytes: entry.bytes },
        "Session index entry exceeds byte bound; not indexed",
      );
      return;
    }

    let bucket = this.buckets.get(bucketKey);
    if (!bucket) {
      bucket = { byLength: new Map() };
      this.buckets.set(bucketKey, bucket);
    }
    bucket.byLength.set(entry.fingerprints.length, entry);
    this.bySessionId.set(entry.sessionId, entry);
    this.bucketOf.set(entry.sessionId, bucketKey);
    this.totalBytes += entry.bytes;
  }

  /**
   * @purpose Read-only lookup of the entry `take()` would claim, without consuming it.
   * @rationale The caller must not pay for a worker spawn when no session can be reused, and it also
   *   needs the session id to evict a stale holder first. Never authoritative — `take()`
   *   re-verifies atomically and is the only operation that grants ownership.
   * @param bucketKey Key from `bucketKey()`.
   * @param fingerprints Fingerprints of the incoming request.
   * @param useMcp Whether the incoming request needs the reverse-MCP bridge.
   * @returns The best matching entry (live reference), or `null` when none matches.
   */
  public peek(
    bucketKey: string,
    fingerprints: string[],
    useMcp: boolean,
    requireDelta = true,
  ): StoredSession | null {
    return this.findBest(bucketKey, fingerprints, useMcp, requireDelta);
  }

  private findBest(
    bucketKey: string,
    fingerprints: string[],
    useMcp: boolean,
    requireDelta: boolean,
  ): StoredSession | null {
    const bucket = this.buckets.get(bucketKey);
    if (!bucket) return null;
    let best: StoredSession | null = null;
    for (const entry of bucket.byLength.values()) {
      if (entry.useMcp !== useMcp) continue;
      if (!isPrefixOf(entry.fingerprints, fingerprints)) continue;
      // Never resume with a delta below the configured minimum. A live worker continuing in place is
      // exempt: it holds the exact same history, so even a single new message is a valid continuation.
      if (
        requireDelta &&
        fingerprints.length - entry.fingerprints.length <
          this.config.SESSION_RESUME_MIN_DELTA_MESSAGES
      ) {
        continue;
      }
      if (!best || entry.fingerprints.length > best.fingerprints.length) best = entry;
    }
    return best;
  }

  /**
   * @purpose Atomically claim the longest stored prefix of `fingerprints` and drop it from the index.
   * @param bucketKey Key from `bucketKey()`.
   * @param fingerprints Fingerprints of the incoming request.
   * @param useMcp Whether the incoming request needs the reverse-MCP bridge.
   * @returns The claimed session (removed from the index), or `null` when no strict prefix exists or
   *   the stored session's tool scope does not match (`useMcp` mismatch), since resuming such a
   *   session would leave the agent unable to call the requested tools.
   * @invariants Mutating: the returned session can never be handed out twice.
   */
  public take(
    bucketKey: string,
    fingerprints: string[],
    useMcp: boolean,
    requireDelta = true,
  ): StoredSession | null {
    const best = this.findBest(bucketKey, fingerprints, useMcp, requireDelta);
    if (!best) return null;

    const sid = best.sessionId;
    const taken: StoredSession = { ...best, lastUsedAt: Date.now() };
    this.remove(sid);
    return taken;
  }

  /**
   * @purpose Mark a session as no longer owned by a live worker, keeping it resumable.
   * @rationale A cleanly reaped session survives its process (`session/close` keeps the server-side
   *   index), so the entry must stay claimable through `session/resume` instead of being discarded.
   * @param sessionId ACP session id.
   * @invariants `take()` and `peek()` keep working; only `workerId` changes.
   */
  public detachWorker(sessionId: string | null): void {
    if (!sessionId) return;
    const entry = this.bySessionId.get(sessionId);
    if (entry) entry.workerId = null;
  }

  /**
   * @purpose Drop a session from every index (compaction, destroy, evict, TTL reap).
   * @param sessionId ACP session id.
   */
  public remove(sessionId: string): void {
    const entry = this.bySessionId.get(sessionId);
    if (!entry) return;
    this.bySessionId.delete(sessionId);
    this.totalBytes -= entry.bytes;

    const bucketKey = this.bucketOf.get(sessionId);
    this.bucketOf.delete(sessionId);
    if (bucketKey === undefined) return;
    const bucket = this.buckets.get(bucketKey);
    if (!bucket) return;
    bucket.byLength.delete(entry.fingerprints.length);
    if (bucket.byLength.size === 0) this.buckets.delete(bucketKey);
  }

  /** @purpose Current bounded usage for `/metrics`. */
  public stats(): SessionIndexStats {
    return { sessions: this.bySessionId.size, bytes: this.totalBytes };
  }

  private oldestEntry(): StoredSession | null {
    let oldest: StoredSession | null = null;
    for (const entry of this.bySessionId.values()) {
      if (!oldest || entry.lastUsedAt < oldest.lastUsedAt) oldest = entry;
    }
    return oldest;
  }
}
