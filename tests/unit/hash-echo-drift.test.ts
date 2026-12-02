import { describe, expect, it } from "vitest";
import {
  computeConfigHash,
  computePrefixHash,
  fingerprintMessage,
} from "../../src/canonical/hash.js";
import type { CanonicalMessage } from "../../src/types/canonical.js";

const CONFIG = {
  model: "gemini-4-hydrogen",
  thoughtLevel: "low",
  system: "You are a coding assistant.",
  tools: [],
  toolChoice: null,
  responseFormat: null,
};

describe("Assistant echo drift must not break warm/resume lookup", () => {
  it("treats text-redacted and text-decorated assistant echoes as the same turn", () => {
    const configHash = computeConfigHash(CONFIG);
    const user: CanonicalMessage = { role: "user", parts: [{ type: "text", text: "hi" }] };
    // Gateway streams "OK"; OpenCode echoes it back as "OK\n\n@2@" (DCP anchor) and some clients
    // drop the text entirely when they re-render.
    const streamed: CanonicalMessage = { role: "assistant", text: "OK", toolCalls: [] };
    const echoed: CanonicalMessage = {
      role: "assistant",
      text: "OK\n\n@2@",
      toolCalls: [],
    };
    const emptied: CanonicalMessage = { role: "assistant", text: "", toolCalls: [] };

    const committed = computePrefixHash(configHash, [user, streamed]);
    expect(computePrefixHash(configHash, [user, echoed])).toBe(committed);
    expect(computePrefixHash(configHash, [user, emptied])).toBe(committed);
  });

  it("still separates turns by tool-call identity", () => {
    const configHash = computeConfigHash(CONFIG);
    const user: CanonicalMessage = { role: "user", parts: [{ type: "text", text: "hi" }] };
    const callA: CanonicalMessage = {
      role: "assistant",
      text: "",
      toolCalls: [{ id: "call_1", name: "read_file", arguments: '{"path":"a"}' }],
    };
    const callB: CanonicalMessage = {
      role: "assistant",
      text: "",
      toolCalls: [{ id: "call_2", name: "read_file", arguments: '{"path":"b"}' }],
    };
    expect(computePrefixHash(configHash, [user, callA])).not.toBe(
      computePrefixHash(configHash, [user, callB]),
    );
  });

  it("still separates turns by user content (fork detection)", () => {
    const configHash = computeConfigHash(CONFIG);
    const a = computePrefixHash(configHash, [
      { role: "user", parts: [{ type: "text", text: "Turn 1 hello" }] },
      { role: "assistant", text: "OK", toolCalls: [] },
    ]);
    const b = computePrefixHash(configHash, [
      { role: "user", parts: [{ type: "text", text: "Turn 1 EDITED" }] },
      { role: "assistant", text: "OK", toolCalls: [] },
    ]);
    expect(a).not.toBe(b);
  });

  it("keeps per-message fingerprints stable across assistant echo drift", () => {
    expect(fingerprintMessage({ role: "assistant", text: "OK", toolCalls: [] })).toBe(
      fingerprintMessage({ role: "assistant", text: "OK\n\n@2@", toolCalls: [] }),
    );
  });
});
