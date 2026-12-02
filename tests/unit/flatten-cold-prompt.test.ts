import { describe, expect, it } from "vitest";
import { buildColdPromptBlocks, buildResumeDeltaBlocks } from "../../src/canonical/flatten.js";
import type { InternalCanonicalRequest } from "../../src/types/canonical.js";

function req(
  messages: InternalCanonicalRequest["messages"],
  overrides: Partial<InternalCanonicalRequest> = {},
): InternalCanonicalRequest {
  return {
    model: "gemini-4-hydrogen",
    thoughtLevel: "low",
    system: "",
    messages,
    tools: [],
    toolChoice: null,
    responseFormat: null,
    parallelToolCalls: true,
    stopSequences: [],
    maxOutputTokens: null,
    stream: false,
    includeUsage: false,
    ignoredParams: [],
    configHash: "cfg",
    systemLines: [],
    fingerprints: [],
    ...overrides,
  };
}

const user = (text: string) => ({
  role: "user" as const,
  parts: [{ type: "text" as const, text }],
});

describe("Cold prompt keeps the live instruction outside the transcript", () => {
  it("sends the final user message as its own block, not as transcript history", () => {
    const blocks = buildColdPromptBlocks(
      req([user("history turn 1"), user("Reply with exactly PINEAPPLE.")]),
    );
    expect(blocks).toHaveLength(2);
    const transcript = (blocks[0] as { text: string }).text;
    const instruction = (blocks[1] as { text: string }).text;

    // The instruction must NOT be buried inside the transcript: a model reading
    // `<conversation_transcript>` describes its contents instead of acting on them.
    expect(transcript).toContain("history turn 1");
    expect(transcript).not.toContain("PINEAPPLE");
    expect(instruction).toContain("PINEAPPLE");
    expect(instruction).not.toContain("conversation_transcript");
  });

  it("still sends a single user message alone without any transcript wrapper", () => {
    const blocks = buildColdPromptBlocks(req([user("Reply with exactly PINEAPPLE.")]));
    expect(blocks).toHaveLength(1);
    expect((blocks[0] as { text: string }).text).toBe("Reply with exactly PINEAPPLE.");
  });

  it("falls back to a full transcript when the last message is not a user turn", () => {
    const blocks = buildColdPromptBlocks(
      req([user("hi"), { role: "assistant", text: "OK", toolCalls: [] }]),
    );
    expect(blocks).toHaveLength(1);
    expect((blocks[0] as { text: string }).text).toContain("conversation_transcript");
  });

  it("keeps the resume delta instruction outside the delta transcript", () => {
    const blocks = buildResumeDeltaBlocks(
      req([user("already upstream"), user("history turn 1"), user("Summarize the conversation.")]),
      1,
    );
    const transcript = (blocks[0] as { text: string }).text;
    const instruction = (blocks[1] as { text: string }).text;
    expect(transcript).toContain("history turn 1");
    expect(transcript).not.toContain("Summarize");
    expect(instruction).toContain("Summarize the conversation.");
  });
});
