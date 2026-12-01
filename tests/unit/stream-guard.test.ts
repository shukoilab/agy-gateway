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

  it("enforces max_tokens cutoff", () => {
    const guard = new StreamGuard([], 3);
    const r1 = guard.push("one two three four five");
    expect(r1.triggered).toBe("length");
    expect(r1.emitText.length).toBeGreaterThan(0);
    expect(r1.emitText.length).toBeLessThan("one two three four five".length);
  });
});
