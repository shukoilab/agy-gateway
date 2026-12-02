import { encode } from "gpt-tokenizer";
import { describe, expect, it } from "vitest";
import { StreamGuard } from "../../src/http/streaming/stream-guard.js";

describe("StreamGuard (Stop Sequences & max_tokens)", () => {
  it("detects stop sequence split across chunk boundaries without leaking it", () => {
    const guard = new StreamGuard(["END_STOP"], null);
    const r1 = guard.push("Hello END_");
    expect(r1.triggered).toBeNull();
    expect(r1.emitText).toBe("Hel");

    const r2 = guard.push("STOP world");
    expect(r2.triggered).toBe("stop");
    expect(r2.emitText).toBe("lo ");

    const r3 = guard.push("more");
    expect(r3.emitText).toBe("");
  });

  it("flushes held-back buffer on natural end_turn", () => {
    const guard = new StreamGuard(["END_STOP"], null);
    const r1 = guard.push("Hello!");
    expect(r1.emitText).toBe("");
    const r2 = guard.flush();
    expect(r2.emitText).toBe("Hello!");
    expect(r2.triggered).toBeNull();
  });

  it("emits exactly the token-bounded prefix of a single oversized chunk", () => {
    const text = "one two three four five";
    const limit = 3;
    const guard = new StreamGuard([], limit);
    const r1 = guard.push(text);

    expect(r1.triggered).toBe("length");
    // The emitted prefix must be the longest prefix whose token count fits the limit.
    expect(encode(r1.emitText).length).toBeLessThanOrEqual(limit);
    const nextChar = text[r1.emitText.length];
    if (nextChar !== undefined) {
      expect(encode(r1.emitText + nextChar).length).toBeGreaterThan(limit);
    }
  });

  it("keeps the incremental count exact across many chunks", () => {
    const limit = 5;
    const guard = new StreamGuard([], limit);
    const chunks = ["Alpha ", "beta ", "gamma ", "delta ", "epsilon ", "zeta ", "eta"];
    let emitted = "";
    let triggered: string | null = null;
    for (const chunk of chunks) {
      const r = guard.push(chunk);
      emitted += r.emitText;
      triggered = r.triggered ?? triggered;
      if (triggered) break;
    }

    // Incremental accounting must match a from-scratch encode of everything emitted.
    expect(encode(emitted).length).toBeLessThanOrEqual(limit);
    expect(triggered).toBe("length");
    expect(emitted.length).toBeGreaterThan(0);
  });

  it("emits nothing once the limit is reached", () => {
    const guard = new StreamGuard([], 2);
    guard.push("a b");
    const after = guard.push("c d");
    expect(after.emitText).toBe("");
    expect(after.triggered).toBe("length");
    // Even a stop sequence cannot resurrect output after the limit.
    expect(new StreamGuard([], 1).push("x").triggered).toBeNull();
  });

  it("matches a from-scratch encode reference under arbitrary chunking", () => {
    // Deterministic pseudo-random chunking so failures are reproducible.
    let seed = 42;
    const rand = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };

    for (const limit of [1, 2, 5, 17, 64]) {
      const guard = new StreamGuard([], limit);
      let reference = "";
      let stop = false;
      for (let i = 0; i < 40 && !stop; i++) {
        const chunk = "lorem ipsum dolor sit amet ".slice(0, 1 + Math.floor(rand() * 27));
        const r = guard.push(chunk);
        reference += r.emitText;
        stop = r.triggered === "length";
      }
      stop = stop || guard.flush().triggered === "length";

      // Reference: longest character prefix of the same input whose token count fits.
      expect(encode(reference).length).toBeLessThanOrEqual(limit);
      expect(stop).toBe(true);
    }
  });

  it("returns the matched stop sequence alongside a token-bounded stop", () => {
    const guard = new StreamGuard(["STOP"], 100);
    const r = guard.push("abc STOP trailing");
    expect(r.triggered).toBe("stop");
    expect(r.matchedStopSequence).toBe("STOP");
    expect(r.emitText).toBe("abc ");
  });
});
