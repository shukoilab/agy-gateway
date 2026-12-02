import type { CanonicalMessage } from "../types/canonical.js";

/**
 * @purpose Detect a suspended-tool turn even when the client appends metadata after the tool result.
 * @rationale Coding agents do not always end the request with `role: "tool"`. OpenCode appends a
 *   `<system-update>` user message, Cline/Roo Code append `<environment_details>`, Claude Code
 *   appends `<system-reminder>`. Treating only strictly-trailing tool messages as resumable made
 *   every such turn fall back to a fresh session and re-buy the whole transcript.
 * @invariants Linear time, no backtracking regex, and metadata-only suffixes never hide a real
 *   user instruction: any post-tool user text outside a complete `<tag>…</tag>` block disqualifies
 *   the turn.
 */
export interface ToolTurn {
  /** Contiguous `role: "tool"` messages that answer the suspended batch, in order. */
  toolMessages: Array<Extract<CanonicalMessage, { role: "tool" }>>;
  /** Concatenated metadata-only user text that followed the tool block, or null when absent. */
  metadataSuffix: string | null;
}

/**
 * @purpose Strip every complete `<tag>…</tag>` block and test whether nothing meaningful remains.
 * @param text Message text.
 * @returns True when the text is only whitespace plus well-formed markup blocks.
 */
export function isMetadataOnly(text: string): boolean {
  let cursor = 0;
  let blocks = 0;
  while (cursor < text.length) {
    const open = text.indexOf("<", cursor);
    if (open === -1) break;
    const nameEnd = text.indexOf(">", open + 1);
    if (nameEnd === -1) return false;

    const rawName = text.slice(open + 1, nameEnd).trim();
    if (rawName === "" || rawName.startsWith("/")) return false;
    const name = rawName.split(/[\s/]/, 1)[0];
    if (name === "") return false;

    const closeTag = `</${name}>`;
    const close = text.indexOf(closeTag, nameEnd + 1);
    if (close === -1) return false;

    if (text.slice(cursor, open).trim() !== "") return false;
    cursor = close + closeTag.length;
    blocks += 1;
  }
  // At least one complete block and nothing but whitespace after the last one.
  return blocks > 0 && text.slice(cursor).trim() === "";
}

function userText(msg: Extract<CanonicalMessage, { role: "user" }>): string {
  return msg.parts.map((p) => (p.type === "text" ? p.text : "")).join("");
}

/**
 * @purpose Locate the tool-result block that answers a suspended batch, tolerating a metadata tail.
 * @param messages Canonical request messages.
 * @returns The tool block plus any metadata-only suffix, or null when the request has none.
 */
export function extractToolTurn(messages: CanonicalMessage[]): ToolTurn | null {
  let end = messages.length;

  // Walk back over trailing user messages that carry only markup metadata.
  let metadataSuffix: string | null = null;
  while (end > 0) {
    const msg = messages[end - 1];
    if (msg.role !== "user") break;
    const text = userText(msg);
    if (!isMetadataOnly(text)) break;
    metadataSuffix = metadataSuffix === null ? text : `${text}\n${metadataSuffix}`;
    end -= 1;
  }

  const toolMessages: Array<Extract<CanonicalMessage, { role: "tool" }>> = [];
  let cursor = end;
  while (cursor > 0) {
    const msg = messages[cursor - 1];
    if (msg.role !== "tool") break;
    toolMessages.unshift(msg);
    cursor -= 1;
  }
  if (toolMessages.length === 0) return null;

  return { toolMessages, metadataSuffix };
}
