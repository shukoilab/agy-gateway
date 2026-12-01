import { describe, expect, it } from "vitest";
import { escapeSlashCommand, escapeXml, flattenTranscript } from "../../src/canonical/flatten.js";

describe("XML Transcript Flattener & Slash-Command Protection", () => {
  it("escapes leading slash commands with zero-width space", () => {
    expect(escapeSlashCommand("/compact")).toBe("\u200B/compact");
    expect(escapeSlashCommand("  /plan")).toBe("  \u200B/plan");
    expect(escapeSlashCommand("hello /compact")).toBe("hello /compact");
  });

  it("escapes XML control characters safely", () => {
    expect(escapeXml(`<tag attr="a&b">`)).toBe("&lt;tag attr=&quot;a&amp;b&quot;&gt;");
  });

  it("flattens multi-turn tool conversation and preserves trailing images", () => {
    const { transcriptXml, trailingImages } = flattenTranscript([
      { role: "user", parts: [{ type: "text", text: "Check API" }] },
      {
        role: "assistant",
        text: "Checking...",
        toolCalls: [{ id: "call_1", name: "get_status", arguments: '{"svc":"api"}' }],
      },
      { role: "tool", toolCallId: "call_1", content: '{"ok":true}' },
      {
        role: "user",
        parts: [
          { type: "text", text: "Summarize" },
          { type: "image", mimeType: "image/png", data: "AAAA", sha256: "abc" },
        ],
      },
    ]);

    expect(transcriptXml).toContain("<conversation_transcript>");
    expect(transcriptXml).toContain('<tool_call id="call_1" name="get_status">');
    expect(transcriptXml).toContain('<turn index="2" role="tool" tool_call_id="call_1">');
    expect(trailingImages).toHaveLength(1);
    expect(trailingImages[0]).toEqual({ type: "image", mimeType: "image/png", data: "AAAA" });
  });
});
