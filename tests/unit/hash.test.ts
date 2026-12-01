import { describe, expect, it } from "vitest";
import {
  canonicalJsonStringify,
  computeConfigHash,
  computePrefixHash,
} from "../../src/canonical/hash.js";

describe("Deterministic JCS & Prefix Hashing", () => {
  it("produces identical JSON regardless of key insertion order", () => {
    const a = canonicalJsonStringify({ b: 2, a: 1, nested: { z: true, x: "hi" } });
    const b = canonicalJsonStringify({ nested: { x: "hi", z: true }, a: 1, b: 2 });
    expect(a).toBe(b);
  });

  it("produces identical configHash for equivalent configs", () => {
    const h1 = computeConfigHash({
      model: "gemini-4-hydrogen",
      thoughtLevel: "medium",
      system: "You are helpful.",
      tools: [],
      toolChoice: null,
      responseFormat: null,
    });
    const h2 = computeConfigHash({
      model: "gemini-4-hydrogen",
      thoughtLevel: "medium",
      system: "You are helpful.",
      tools: [],
      toolChoice: null,
      responseFormat: null,
    });
    expect(h1).toBe(h2);
    expect(h1).toHaveLength(64);
  });

  it("produces different prefixHash on history edit (fork miss)", () => {
    const configHash = computeConfigHash({
      model: "gemini-4-hydrogen",
      thoughtLevel: "medium",
      system: "",
      tools: [],
      toolChoice: null,
      responseFormat: null,
    });
    const h1 = computePrefixHash(configHash, [
      { role: "user", parts: [{ type: "text", text: "Hello" }] },
    ]);
    const h2 = computePrefixHash(configHash, [
      { role: "user", parts: [{ type: "text", text: "Hello!" }] },
    ]);
    expect(h1).not.toBe(h2);
  });
});
