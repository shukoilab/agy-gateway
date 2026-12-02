import { createHash } from "node:crypto";
import type { CanonicalMessage, CanonicalToolCall } from "../types/canonical.js";
import type { ResponseFormat, ToolChoice, ToolDefinition } from "../types/openai.js";

/**
 * @purpose Deterministic JSON Canonicalization Scheme (JCS-style recursive key-sorted serialization) and SHA-256 prefix hashing.
 * @rationale Ensures identical semantic requests produce identical cache keys regardless of JSON property order or whitespace.
 * @invariants Pure functions; O(N) in serialized payload size.
 */
function sortValue(value: unknown): unknown {
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map(sortValue);
  }
  const record = value as Record<string, unknown>;
  const sorted: Record<string, unknown> = {};
  const keys = Object.keys(record).sort();
  for (const key of keys) {
    const v = record[key];
    if (v !== undefined) {
      sorted[key] = sortValue(v);
    }
  }
  return sorted;
}

/**
 * @purpose Serialize any JSON-compatible value with recursively sorted object keys.
 * @param value Input value.
 * @returns Deterministic JSON string.
 */
export function canonicalJsonStringify(value: unknown): string {
  return JSON.stringify(sortValue(value));
}

/**
 * @purpose Compute lowercase hex SHA-256 digest of a UTF-8 string or Buffer.
 * @param input String or Buffer to hash.
 * @returns 64-character hex SHA-256 digest.
 */
export function sha256Hex(input: string | Buffer): string {
  return createHash("sha256").update(input).digest("hex");
}

/**
 * @purpose Normalize a tool call's JSON arguments string deterministically if valid JSON.
 * @param rawArgs Raw arguments string.
 * @returns Canonicalized JSON string, or trimmed raw string if not valid JSON.
 */
export function canonicalizeArguments(rawArgs: string): string {
  try {
    const parsed: unknown = JSON.parse(rawArgs);
    return canonicalJsonStringify(parsed);
  } catch {
    return rawArgs.trim();
  }
}

export interface ConfigHashInput {
  model: string;
  thoughtLevel: string;
  system: string;
  tools: ToolDefinition[];
  toolChoice: ToolChoice | null;
  responseFormat: ResponseFormat | null;
}

/**
 * @purpose Compute deterministic SHA-256 hash of request configuration (model, thoughtLevel, system, tools, toolChoice, responseFormat).
 * @param input Canonical configuration fields.
 * @returns 64-char hex SHA-256 configHash.
 */
export function computeConfigHash(input: ConfigHashInput): string {
  return sha256Hex(canonicalJsonStringify(input));
}

function toHashableMessage(msg: CanonicalMessage): unknown {
  if (msg.role === "user") {
    return {
      role: "user",
      parts: msg.parts.map((p) =>
        p.type === "text" ? { type: "text", text: p.text } : { type: "image", sha256: p.sha256 },
      ),
    };
  }
  if (msg.role === "assistant") {
    return {
      role: "assistant",
      // Assistant text is deliberately excluded: clients rewrite what they echo back (OpenCode and
      // the DCP plugin append `@N@` anchors, others trim or re-render), so hashing it made every
      // warm/resume lookup miss while the upstream ACP session still held the original text.
      // The upstream session is authoritative for assistant turns; only request-side content
      // (user/system/tool + tool-call identity) may prove conversation identity.
      // `arguments` is already canonical at ingest (normalize.ts); re-canonicalizing here cost a
      // second JSON.parse + deep sort per tool call per request. Kept idempotent-safe instead.
      toolCalls: msg.toolCalls.map((tc: CanonicalToolCall) => ({
        id: tc.id,
        name: tc.name,
        arguments: tc.arguments,
      })),
    };
  }
  return {
    role: "tool",
    toolCallId: msg.toolCallId,
    content: msg.content,
  };
}

/**
 * @purpose Compute the identity fingerprint of a single canonical message.
 * @param msg Canonical message.
 * @returns 64-char hex SHA-256 digest over the message's canonical form.
 * @invariants Equal iff the two messages hash to the same canonical JSON; feeds the resume prefix proof.
 */
export function fingerprintMessage(msg: CanonicalMessage): string {
  return sha256Hex(canonicalJsonStringify(toHashableMessage(msg)));
}

/**
 * @purpose Compute the identity fingerprint of every message, in order.
 * @param messages Canonical messages.
 * @returns Array of 64-char hex digests aligned with `messages` indices.
 */
export function fingerprintMessages(messages: CanonicalMessage[]): string[] {
  return messages.map(fingerprintMessage);
}

/**
 * @purpose Compute deterministic SHA-256 prefix hash for a configHash + canonical message slice.
 * @param configHash Precomputed configHash.
 * @param messages Canonical messages slice.
 * @returns 64-char hex SHA-256 prefix hash.
 */
export function computePrefixHash(configHash: string, messages: CanonicalMessage[]): string {
  return sha256Hex(
    canonicalJsonStringify({
      configHash,
      messages: messages.map(toHashableMessage),
    }),
  );
}
