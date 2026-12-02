import { describe, expect, it } from "vitest";
import { extractToolTurn } from "../../src/canonical/tool-turn.js";
import type { CanonicalMessage } from "../../src/types/canonical.js";

const user = (text: string): CanonicalMessage => ({
  role: "user",
  parts: text.length > 0 ? [{ type: "text", text }] : [],
});
const assistant = (toolIds: string[]): CanonicalMessage => ({
  role: "assistant",
  text: "",
  toolCalls: toolIds.map((id) => ({ id, name: "shell", arguments: "{}" })),
});
const tool = (id: string, content: string): CanonicalMessage => ({
  role: "tool",
  toolCallId: id,
  content,
});

describe("extractToolTurn", () => {
  it("finds a strictly trailing tool block", () => {
    const turn = extractToolTurn([user("hi"), assistant(["call_1"]), tool("call_1", "ok")]);
    expect(turn?.toolMessages.map((m) => m.toolCallId)).toEqual(["call_1"]);
    expect(turn?.metadataSuffix).toBeNull();
  });

  it("finds a tool block followed by an OpenCode <system-update> tail", () => {
    const turn = extractToolTurn([
      user("run it"),
      assistant(["call_1"]),
      tool("call_1", "CAPTURE1"),
      user("<system-update>\nThe tool catalog changed.\n</system-update>"),
    ]);
    expect(turn?.toolMessages.map((m) => m.toolCallId)).toEqual(["call_1"]);
    expect(turn?.metadataSuffix).toContain("<system-update>");
  });

  it("collects a parallel batch in order", () => {
    const turn = extractToolTurn([
      user("read two files"),
      assistant(["call_1", "call_2"]),
      tool("call_1", "a"),
      tool("call_2", "b"),
    ]);
    expect(turn?.toolMessages.map((m) => m.toolCallId)).toEqual(["call_1", "call_2"]);
  });

  it("returns null when a real user instruction follows the tool result", () => {
    const turn = extractToolTurn([
      user("run it"),
      assistant(["call_1"]),
      tool("call_1", "ok"),
      user("now also deploy it"),
    ]);
    expect(turn).toBeNull();
  });

  it("returns null when there is no tool block at all", () => {
    expect(extractToolTurn([user("hi"), assistant([])])).toBeNull();
    expect(extractToolTurn([])).toBeNull();
  });

  it("covers Cline <environment_details> and Claude Code <system-reminder> tails", () => {
    for (const metadata of [
      "<environment_details>\ncwd=/repo\n</environment_details>",
      "<system-reminder>be brief</system-reminder>",
    ]) {
      const turn = extractToolTurn([
        user("go"),
        assistant(["call_1"]),
        tool("call_1", "ok"),
        user(metadata),
      ]);
      expect(turn?.toolMessages).toHaveLength(1);
      expect(turn?.metadataSuffix).toBe(metadata);
    }
  });
});
