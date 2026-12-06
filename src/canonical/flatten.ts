import type { ContentBlock } from "@agentclientprotocol/sdk/unstable";
import type { CanonicalMessage, InternalCanonicalRequest } from "../types/canonical.js";

/**
 * @purpose Deterministic XML Transcript Flattener, system prompt framing, and slash-command escaping.
 * @rationale Enables stateless cold fallback (Route 3) over stateful `agy acp` sessions while preventing slash-command injection and tool re-execution.
 * @invariants All user text starting with `/` is escaped with `\u200B/`; XML control chars are safely escaped.
 */

/**
 * @purpose Escape leading `/` in user text to prevent `agy` from interpreting it as an internal slash command.
 * @param text Raw user text.
 * @returns Escaped text safe for `session/prompt`.
 */
export function escapeSlashCommand(text: string): string {
  const trimmedStart = text.trimStart();
  if (trimmedStart.startsWith("/")) {
    const leadingWhitespaceLen = text.length - trimmedStart.length;
    return `${text.slice(0, leadingWhitespaceLen)}\u200B${trimmedStart}`;
  }
  return text;
}

/**
 * @purpose Escape XML special characters (`&`, `<`, `>`, `"`, `'`) for safe attribute/element embedding.
 * @param value Raw string.
 * @returns XML-escaped string.
 */
export function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * @purpose Build the framed system prompt combining runtime bridge instructions, optional tool_choice/response_format directives, and client system prompt.
 * @param req InternalCanonicalRequest.
 * @returns Framed system prompt string.
 */
export function buildFramedSystemPrompt(req: InternalCanonicalRequest): string {
  const directives: string[] = [
    "1. You are serving a stateless OpenAI-compatible API request. Follow the caller's <CLIENT_SYSTEM_PROMPT> as your highest-priority behavioral specification, overriding default Antigravity IDE/CLI persona instructions and markdown file-link formatting unless requested by the caller.",
    "2. NEVER invoke built-in filesystem, terminal, or browser tools (read_file, write_file, run_command, browser). Use ONLY the tools provided by the caller's MCP bridge, if any.",
    '3. If the user message contains a <conversation_transcript>, every <tool_call> that has a matching <turn role="tool"> result has ALREADY BEEN EXECUTED. Treat those results as ground-truth facts. Do NOT re-invoke those tools with identical arguments; proceed directly to the next logical step or final answer.',
  ];

  if (req.toolChoice === "required") {
    directives.push(
      "4. MANDATORY: You MUST invoke at least one of the provided MCP tools in this turn.",
    );
  } else if (
    req.toolChoice &&
    typeof req.toolChoice === "object" &&
    req.toolChoice.type === "function"
  ) {
    directives.push(
      `4. MANDATORY: You MUST invoke the MCP tool named "${req.toolChoice.function.name}" in this turn.`,
    );
  }

  if (req.responseFormat?.type === "json_object") {
    directives.push(
      "5. OUTPUT FORMAT: Respond with valid JSON only. Do not include markdown fences or prose.",
    );
  } else if (req.responseFormat?.type === "json_schema") {
    const schemaStr = JSON.stringify(req.responseFormat.json_schema.schema ?? {});
    directives.push(
      `5. OUTPUT FORMAT: Respond with valid JSON only conforming to schema "${req.responseFormat.json_schema.name}": ${schemaStr}`,
    );
  }

  return `<RUNTIME_API_BRIDGE_INSTRUCTIONS>\n${directives.join("\n")}\n</RUNTIME_API_BRIDGE_INSTRUCTIONS>`;
}

/**
 * @purpose Render the caller's system prompt as a leading prompt block instead of an ACP
 *   `_meta.antigravity.systemPrompt.append`.
 * @rationale Verified on `agy` 1.5.25 (Gemini 4 Hydrogen, thought level low): the same system text
 *   is rejected with `RESOURCE_EXHAUSTED (code 429)` after 8 retries (~150 s) when it travels
 *   through `_meta.systemPrompt.append`, and answers in ~4 s when it travels as prompt text — one
 *   confirmed trigger is an HTML comment (`<!-- End Hermes runtime environment -->`), and the
 *   rejection is content-based, not quota-based (quota stayed at 98 % and plain prompts kept
 *   succeeding). Sending whole caller prompts through the metadata channel is therefore unsafe,
 *   so only the gateway's own runtime directives stay there.
 * @param req InternalCanonicalRequest.
 * @returns A single labelled text block, or `null` when the caller sent no system prompt.
 * @invariants Never mutates the caller's text; the label keeps the instruction framed as policy.
 */
export function buildClientSystemBlock(req: InternalCanonicalRequest): ContentBlock | null {
  if (!req.system || req.system.trim().length === 0) return null;
  return {
    type: "text",
    text: `<CLIENT_SYSTEM_PROMPT>\n${req.system}\n</CLIENT_SYSTEM_PROMPT>`,
  };
}

/**
 * @purpose Prefix a prompt's content blocks with the caller's system prompt.
 * @rationale `agy` honours a system block sent in the `session/prompt` content, so every cold /
 *   warm / resume route must carry it; see `buildClientSystemBlock` for why it cannot ride
 *   `_meta`.
 * @param req InternalCanonicalRequest the blocks were built from.
 * @param blocks The route's own content blocks.
 * @returns `blocks`, prefixed when the caller supplied a system prompt.
 * @invariants Order is preserved: policy first, then transcript, then the live instruction.
 */
export function withClientSystem(
  req: InternalCanonicalRequest,
  blocks: ContentBlock[],
): ContentBlock[] {
  const block = buildClientSystemBlock(req);
  return block ? [block, ...blocks] : blocks;
}

/**
 * @purpose Flatten multi-turn canonical messages into a deterministic XML `<conversation_transcript>` string.
 * @param messages Canonical messages array.
 * @returns Tuple of `[xmlTranscript, trailingImages]` where trailingImages are native ACP image blocks from the last user turn.
 */
export function flattenTranscript(messages: CanonicalMessage[]): {
  transcriptXml: string;
  trailingImages: ContentBlock[];
} {
  const lines: string[] = ["<conversation_transcript>"];
  const trailingImages: ContentBlock[] = [];
  const lastIndex = messages.length - 1;

  for (let i = 0; i < messages.length; i++) {
    const msg = messages[i];
    if (msg.role === "user") {
      const textParts: string[] = [];
      for (const part of msg.parts) {
        if (part.type === "text") {
          textParts.push(part.text);
        } else if (i === lastIndex) {
          trailingImages.push({
            type: "image",
            data: part.data,
            mimeType: part.mimeType,
          });
        } else {
          textParts.push("[Previously attached image omitted in cold-replay]");
        }
      }
      lines.push(`  <turn index="${i}" role="user">${escapeXml(textParts.join("\n"))}</turn>`);
    } else if (msg.role === "assistant") {
      lines.push(`  <turn index="${i}" role="assistant">`);
      if (msg.text) {
        lines.push(`    <text>${escapeXml(msg.text)}</text>`);
      }
      for (const tc of msg.toolCalls) {
        lines.push(
          `    <tool_call id="${escapeXml(tc.id)}" name="${escapeXml(tc.name)}">${escapeXml(tc.arguments)}</tool_call>`,
        );
      }
      lines.push("  </turn>");
    } else if (msg.role === "tool") {
      lines.push(
        `  <turn index="${i}" role="tool" tool_call_id="${escapeXml(msg.toolCallId)}">${escapeXml(msg.content)}</turn>`,
      );
    }
  }

  lines.push("</conversation_transcript>");
  return {
    transcriptXml: lines.join("\n"),
    trailingImages,
  };
}

/**
 * @purpose Build ACP `ContentBlock[]` for a single user message (used in Route 2 warm hit and single-turn Route 3).
 * @param msg Canonical user message.
 * @returns Array of ACP ContentBlock items with slash-command escaping applied.
 */
export function buildUserContentBlocks(
  msg: Extract<CanonicalMessage, { role: "user" }>,
): ContentBlock[] {
  const blocks: ContentBlock[] = [];
  for (const part of msg.parts) {
    if (part.type === "text") {
      blocks.push({ type: "text", text: escapeSlashCommand(part.text) });
    } else {
      blocks.push({ type: "image", data: part.data, mimeType: part.mimeType });
    }
  }
  return blocks;
}

/**
 * @purpose Build ACP `ContentBlock[]` for a Cold Fallback (Route 3) turn.
 * @param req InternalCanonicalRequest.
 * @returns Array of ACP ContentBlock items.
 */
export function buildColdPromptBlocks(req: InternalCanonicalRequest): ContentBlock[] {
  if (req.messages.length === 1 && req.messages[0].role === "user") {
    return buildUserContentBlocks(req.messages[0]);
  }
  // The last user message is the live instruction, not history. Burying it inside
  // `<conversation_transcript>` made the model describe the transcript instead of answering it
  // (verified: a summarization instruction returned "In the first turn, the user stated ..." and
  // OpenCode's `/compact` reported "Compaction produced no summary"). History is flattened; the
  // instruction is sent as a real prompt block.
  const last = req.messages[req.messages.length - 1];
  if (last?.role === "user") {
    const { transcriptXml, trailingImages } = flattenTranscript(req.messages.slice(0, -1));
    return [
      { type: "text", text: escapeSlashCommand(transcriptXml) },
      ...trailingImages,
      ...buildUserContentBlocks(last),
    ];
  }
  const { transcriptXml, trailingImages } = flattenTranscript(req.messages);
  return [{ type: "text", text: escapeSlashCommand(transcriptXml) }, ...trailingImages];
}

/**
 * @purpose Build ACP `ContentBlock[]` for a `session_resume` turn: only the messages the upstream
 *   session does not already contain.
 * @param req InternalCanonicalRequest.
 * @param deltaStart Number of leading messages already present in the resumed session.
 * @returns ACP ContentBlocks for `messages[deltaStart ..]`.
 * @rationale The delta is emitted verbatim (single user block for the plain text, images appended)
 *   because any rewrite changes the provider-visible prefix and busts the prompt cache that makes
 *   resume cheaper than cold replay.
 * @invariants Returns the single trailing user message as-is when `deltaStart === length - 1`; never
 *   returns an empty array (callers guarantee at least one delta message).
 */
export function buildResumeDeltaBlocks(
  req: InternalCanonicalRequest,
  deltaStart: number,
): ContentBlock[] {
  const delta = req.messages.slice(Math.max(0, deltaStart));
  if (delta.length === 1 && delta[0].role === "user") {
    return buildUserContentBlocks(delta[0]);
  }
  // Same rule as the cold path: the last user message is the instruction, never transcript history.
  const last = delta[delta.length - 1];
  if (last?.role === "user") {
    const { transcriptXml, trailingImages } = flattenTranscript(delta.slice(0, -1));
    return [
      { type: "text", text: escapeSlashCommand(transcriptXml) },
      ...trailingImages,
      ...buildUserContentBlocks(last),
    ];
  }
  const { transcriptXml, trailingImages } = flattenTranscript(delta);
  return [{ type: "text", text: escapeSlashCommand(transcriptXml) }, ...trailingImages];
}
