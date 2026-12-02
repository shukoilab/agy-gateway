import type { ResponseFormat, ToolChoice, ToolDefinition } from "./openai.js";

/**
 * @purpose Internal Canonical Request (ICR) and Pattern C routing types.
 * @rationale Decouples external OpenAI wire format from deterministic prefix hashing, ACP worker execution, and XML transcript flattening.
 * @invariants All image payloads are pre-validated and hashed; tool definitions are sorted by function.name ascending.
 */

export type ThoughtLevel = "low" | "medium" | "high" | "xhigh";

export type RouteType = "tool_resume" | "warm_hit" | "session_resume" | "cold_fallback";

export interface CanonicalTextPart {
  type: "text";
  text: string;
}

export interface CanonicalImagePart {
  type: "image";
  mimeType: string;
  data: string;
  sha256: string;
}

export type CanonicalContentPart = CanonicalTextPart | CanonicalImagePart;

export interface CanonicalToolCall {
  id: string;
  name: string;
  arguments: string;
}

export type CanonicalMessage =
  | {
      role: "user";
      parts: CanonicalContentPart[];
    }
  | {
      role: "assistant";
      text: string;
      toolCalls: CanonicalToolCall[];
    }
  | {
      role: "tool";
      toolCallId: string;
      content: string;
    };

export interface InternalCanonicalRequest {
  model: string;
  thoughtLevel: ThoughtLevel;
  system: string;
  messages: CanonicalMessage[];
  tools: ToolDefinition[];
  toolChoice: ToolChoice | null;
  responseFormat: ResponseFormat | null;
  parallelToolCalls: boolean;
  stopSequences: string[];
  maxOutputTokens: number | null;
  stream: boolean;
  includeUsage: boolean;
  ignoredParams: string[];
  configHash: string;
  /**
   * Per-line fingerprints of `system`. The upstream ACP session cannot change its system prompt
   * after `session/new`, so reuse compatibility is proven by line-subsequence containment rather
   * than a full equality hash.
   */
  systemLines: string[];
  /**
   * Per-message identity fingerprints (`f64[i]` = SHA-256 of canonical message `i`).
   * Used by the session-resume index to prove a stored conversation is a strict prefix
   * of this request; fed by `normalizeRequest` in the same pass that hashes the prefix.
   */
  fingerprints: string[];
}
