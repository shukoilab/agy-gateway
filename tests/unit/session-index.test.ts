import { describe, expect, it } from "vitest";
import { SessionIndex } from "../../src/canonical/session-index.js";
import { loadConfig } from "../../src/config.js";
import { createLogger } from "../../src/utils/logger.js";

const logger = createLogger("silent");
const config = loadConfig({
  SESSION_INDEX_MAX_ENTRIES: "4",
  SESSION_INDEX_MAX_BYTES: "65536",
  SESSION_RESUME_MIN_DELTA_MESSAGES: "1",
});

function fp(...ids: string[]): string[] {
  // Stable 64-char fingerprints standing in for SHA-256 digests.
  return ids.map((id) => id.padEnd(64, "0"));
}

function index(): SessionIndex {
  return new SessionIndex(config, logger);
}

describe("SessionIndex prefix proof", () => {
  it("resumes when the stored history is a strict prefix (delta is the new user turn)", () => {
    const idx = index();
    const bucket = SessionIndex.bucketKey("cfg", fp("m0")) as string;
    idx.register(bucket, {
      sessionId: "s1",
      workerId: null,
      model: "m",
      thoughtLevel: "medium",
      useMcp: false,
      systemLines: [],
      fingerprints: fp("m0", "m1"),
      bytes: 0,
      lastUsedAt: 0,
    });

    const taken = idx.take(bucket, fp("m0", "m1", "m2"), false);
    expect(taken?.sessionId).toBe("s1");
    expect(idx.stats().sessions).toBe(0);
  });

  it("refuses resume when an earlier message changed (history edit)", () => {
    const idx = index();
    const bucket = SessionIndex.bucketKey("cfg", fp("m0")) as string;
    idx.register(bucket, {
      sessionId: "s1",
      workerId: null,
      model: "m",
      thoughtLevel: "medium",
      useMcp: false,
      systemLines: [],
      fingerprints: fp("m0", "m1"),
      bytes: 0,
      lastUsedAt: 0,
    });

    expect(idx.take(bucket, fp("m0", "m1-CHANGED", "m2"), false)).toBeNull();
    // The entry survives a failed match so a later valid continuation can still use it.
    expect(idx.stats().sessions).toBe(1);
  });

  it("refuses resume on rewind (stored longer than incoming)", () => {
    const idx = index();
    const bucket = SessionIndex.bucketKey("cfg", fp("m0")) as string;
    idx.register(bucket, {
      sessionId: "s1",
      workerId: null,
      model: "m",
      thoughtLevel: "medium",
      useMcp: false,
      systemLines: [],
      fingerprints: fp("m0", "m1", "m2"),
      bytes: 0,
      lastUsedAt: 0,
    });

    expect(idx.take(bucket, fp("m0", "m1"), false)).toBeNull();
  });

  it("is single-owner: two takes cannot both succeed", () => {
    const idx = index();
    const bucket = SessionIndex.bucketKey("cfg", fp("m0")) as string;
    idx.register(bucket, {
      sessionId: "s1",
      workerId: null,
      model: "m",
      thoughtLevel: "medium",
      useMcp: false,
      systemLines: [],
      fingerprints: fp("m0"),
      bytes: 0,
      lastUsedAt: 0,
    });

    expect(idx.take(bucket, fp("m0", "m1"), false)?.sessionId).toBe("s1");
    expect(idx.take(bucket, fp("m0", "m1"), false)).toBeNull();
  });

  it("picks the longest matching prefix among siblings", () => {
    const idx = index();
    const bucket = SessionIndex.bucketKey("cfg", fp("m0")) as string;
    idx.register(bucket, {
      sessionId: "short",
      model: "m",
      thoughtLevel: "medium",
      useMcp: false,
      systemLines: [],
      fingerprints: fp("m0", "m1"),
      bytes: 0,
      lastUsedAt: 1,
    });
    idx.register(bucket, {
      sessionId: "long",
      model: "m",
      thoughtLevel: "medium",
      useMcp: false,
      systemLines: [],
      fingerprints: fp("m0", "m1", "m2"),
      bytes: 0,
      lastUsedAt: 0,
    });

    expect(idx.take(bucket, fp("m0", "m1", "m2", "m3"), false)?.sessionId).toBe("long");
  });

  it("enforces the minimum delta and never resumes with nothing to send", () => {
    const idx = index();
    const bucket = SessionIndex.bucketKey("cfg", fp("m0")) as string;
    idx.register(bucket, {
      sessionId: "s1",
      workerId: null,
      model: "m",
      thoughtLevel: "medium",
      useMcp: false,
      systemLines: [],
      fingerprints: fp("m0", "m1"),
      bytes: 0,
      lastUsedAt: 0,
    });

    expect(idx.take(bucket, fp("m0", "m1"), false)).toBeNull();
  });

  it("isolates conversations by bucket (parallel threads never cross-resume)", () => {
    const idx = index();
    const bucketA = SessionIndex.bucketKey("cfg", fp("a0")) as string;
    idx.register(bucketA, {
      sessionId: "A",
      model: "m",
      thoughtLevel: "medium",
      useMcp: false,
      systemLines: [],
      fingerprints: fp("a0"),
      bytes: 0,
      lastUsedAt: 0,
    });

    expect(
      idx.take(SessionIndex.bucketKey("cfg", fp("b0")) as string, fp("b0", "b1"), false),
    ).toBeNull();
    expect(idx.take(bucketA, fp("a0", "a1"), false)?.sessionId).toBe("A");
  });

  it("removes the oldest entry when the entry cap is reached", () => {
    const idx = index();
    for (let i = 0; i < 6; i++) {
      idx.register(SessionIndex.bucketKey("cfg", fp(`k${i}`)) as string, {
        sessionId: `s${i}`,
        model: "m",
        thoughtLevel: "medium",
        useMcp: false,
        systemLines: [],
        fingerprints: fp(`k${i}`),
        bytes: 0,
        lastUsedAt: i,
      });
    }
    expect(idx.stats().sessions).toBe(4);
    expect(
      idx.take(SessionIndex.bucketKey("cfg", fp("k0")) as string, fp("k0", "x"), false),
    ).toBeNull();
    expect(
      idx.take(SessionIndex.bucketKey("cfg", fp("k5")) as string, fp("k5", "x"), false)?.sessionId,
    ).toBe("s5");
  });

  it("refuses resume when the tool scope changed (MCP binding mismatch)", () => {
    const idx = index();
    const bucket = SessionIndex.bucketKey("cfg", fp("m0")) as string;
    idx.register(bucket, {
      sessionId: "toolish",
      model: "m",
      thoughtLevel: "medium",
      useMcp: true,
      systemLines: [],
      fingerprints: fp("m0"),
      bytes: 0,
      lastUsedAt: 0,
    });

    // A tool-less continuation cannot reuse a session bound to the MCP bridge.
    expect(idx.take(bucket, fp("m0", "m1"), false)).toBeNull();
    // The entry survives so a later tool-bearing continuation still resumes it.
    expect(idx.take(bucket, fp("m0", "m1"), true)?.sessionId).toBe("toolish");
  });

  it("peek reports a claimable session without consuming it", () => {
    const idx = index();
    const bucket = SessionIndex.bucketKey("cfg", fp("m0")) as string;
    idx.register(bucket, {
      sessionId: "s1",
      workerId: null,
      model: "m",
      thoughtLevel: "medium",
      useMcp: false,
      systemLines: [],
      fingerprints: fp("m0", "m1"),
      bytes: 0,
      lastUsedAt: 0,
    });

    expect(idx.peek(bucket, fp("m0", "m1", "m2"), false)?.sessionId).toBe("s1");
    // Still claimable: peek is non-destructive.
    expect(idx.stats().sessions).toBe(1);
    expect(idx.take(bucket, fp("m0", "m1", "m2"), false)?.sessionId).toBe("s1");
    expect(idx.peek(bucket, fp("m0", "m1", "m2"), false)).toBeNull();
  });

  it("drops a session on compaction/destroy invalidation", () => {
    const idx = index();
    const bucket = SessionIndex.bucketKey("cfg", fp("m0")) as string;
    idx.register(bucket, {
      sessionId: "s1",
      workerId: null,
      model: "m",
      thoughtLevel: "medium",
      useMcp: false,
      systemLines: [],
      fingerprints: fp("m0"),
      bytes: 0,
      lastUsedAt: 0,
    });
    idx.remove("s1");
    expect(idx.stats().sessions).toBe(0);
    expect(idx.take(bucket, fp("m0", "m1"), false)).toBeNull();
  });
  it("reuses a live worker in place without a delta requirement", () => {
    const idx = index();
    const bucket = SessionIndex.bucketKey("cfg", fp("m0")) as string;
    idx.register(bucket, {
      sessionId: "s1",
      workerId: "w1",
      model: "m",
      thoughtLevel: "medium",
      useMcp: false,
      systemLines: [],
      fingerprints: fp("m0", "m1"),
      bytes: 0,
      lastUsedAt: 0,
    });

    // Live-continuation claim (`requireDelta: false`) accepts the worker's own head.
    expect(idx.peek(bucket, fp("m0", "m1"), false, false)?.workerId).toBe("w1");
    // Resume claim keeps the min-delta guard: replaying zero new messages is pointless.
    expect(idx.peek(bucket, fp("m0", "m1"), false, true)).toBeNull();
    // The next user turn is still a strict prefix match for both.
    expect(idx.take(bucket, fp("m0", "m1", "m2"), false, false)?.sessionId).toBe("s1");
  });

  it("keeps a reaped session claimable after its worker detaches", () => {
    const idx = index();
    const bucket = SessionIndex.bucketKey("cfg", fp("m0")) as string;
    idx.register(bucket, {
      sessionId: "s1",
      workerId: "w1",
      model: "m",
      thoughtLevel: "medium",
      useMcp: false,
      systemLines: [],
      fingerprints: fp("m0"),
      bytes: 0,
      lastUsedAt: 0,
    });

    idx.detachWorker("s1");
    expect(idx.peek(bucket, fp("m0", "m1"), false, false)?.workerId).toBeNull();
    // Resume still proves the prefix even though no live worker exists.
    expect(idx.take(bucket, fp("m0", "m1"), false, true)?.sessionId).toBe("s1");
  });

  it("serves the longest prefix when several stored lengths match", () => {
    const idx = index();
    const bucket = SessionIndex.bucketKey("cfg", fp("m0")) as string;
    for (const [sid, len] of [
      ["s-short", 1],
      ["s-long", 2],
    ] as const) {
      idx.register(bucket, {
        sessionId: sid,
        workerId: null,
        model: "m",
        thoughtLevel: "medium",
        useMcp: false,
        systemLines: [],
        fingerprints: fp(...Array.from({ length: len }, (_, i) => `m${i}`)),
        bytes: 0,
        lastUsedAt: 0,
      });
    }
    expect(idx.take(bucket, fp("m0", "m1", "m2"), false, false)?.sessionId).toBe("s-long");
  });

  it("tolerates a plugin line inserted into the system prompt between turns", () => {
    const idx = index();
    const bucket = SessionIndex.bucketKey("cfg", fp("m0")) as string;
    // Turn 1 prompt: two lines. Turn 2 prompt: the same two lines plus an injected hint line.
    idx.register(bucket, {
      sessionId: "s1",
      workerId: null,
      model: "m",
      thoughtLevel: "medium",
      useMcp: false,
      systemLines: ["hash-a", "hash-b"],
      fingerprints: fp("m0"),
      bytes: 0,
      lastUsedAt: 0,
    });
    expect(
      idx.peek(bucket, fp("m0", "m1"), false, false, ["hash-a", "hash-hint", "hash-b"]),
    ).not.toBeNull();
    // The inserted line may also disappear again on a later turn.
    expect(idx.peek(bucket, fp("m0", "m1"), false, false, ["hash-a", "hash-b"])).not.toBeNull();
  });

  it("refuses a session whose system instruction line actually changed", () => {
    const idx = index();
    const bucket = SessionIndex.bucketKey("cfg", fp("m0")) as string;
    idx.register(bucket, {
      sessionId: "s1",
      workerId: null,
      model: "m",
      thoughtLevel: "medium",
      useMcp: false,
      systemLines: ["hash-a", "hash-b"],
      fingerprints: fp("m0"),
      bytes: 0,
      lastUsedAt: 0,
    });
    // Same line count, different instruction: a real drift, not an insertion.
    expect(idx.peek(bucket, fp("m0", "m1"), false, false, ["hash-a", "hash-EDITED"])).toBeNull();
    // Reordering is an edit too, never an insertion.
    expect(idx.peek(bucket, fp("m0", "m1"), false, false, ["hash-b", "hash-a"])).toBeNull();
  });

  it("refuses drift larger than the configured tolerance", () => {
    const idx = index();
    const bucket = SessionIndex.bucketKey("cfg", fp("m0")) as string;
    idx.register(bucket, {
      sessionId: "s1",
      workerId: null,
      model: "m",
      thoughtLevel: "medium",
      useMcp: false,
      systemLines: ["hash-a", "hash-b"],
      fingerprints: fp("m0"),
      bytes: 0,
      lastUsedAt: 0,
    });
    // A wholesale rewrite of the prompt is not line drift; it must fall back to cold.
    const wholesale = Array.from({ length: 64 }, (_, i) => `other-${i}`);
    expect(idx.peek(bucket, fp("m0", "m1"), false, false, wholesale)).toBeNull();
  });
});
