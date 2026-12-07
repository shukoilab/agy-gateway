import type { GatewayConfig } from "../config.js";
import type {
  CanonicalContentPart,
  CanonicalImagePart,
  CanonicalMessage,
  InternalCanonicalRequest,
  ThoughtLevel,
} from "../types/canonical.js";
import type { ChatCompletionRequest, ToolDefinition } from "../types/openai.js";
import { assertSafeRemoteUrl } from "../utils/ssrf.js";
import {
  canonicalizeArguments,
  computeConfigHash,
  fingerprintMessages,
  sha256Hex,
  systemLineHashesOf,
} from "./hash.js";

/**
 * @purpose OpenAI ChatCompletionRequest -> InternalCanonicalRequest (ICR) normalizer.
 * @rationale Enforces unsupported-parameter rejection, SSRF-safe image preprocessing, and deterministic prefix hashing before routing.
 * @invariants Never mutates input request; throws typed RequestValidationError on invalid/unsupported inputs.
 */

const ALLOWED_IMAGE_MIMES = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);

const IGNORED_PARAM_KEYS = [
  "temperature",
  "top_p",
  "seed",
  "presence_penalty",
  "frequency_penalty",
  "user",
  "prompt_cache_key",
  "metadata",
  "store",
  "service_tier",
] as const;

export class RequestValidationError extends Error {
  public readonly statusCode: number;
  public readonly type: string;
  public readonly code: string;
  public readonly param: string | null;

  constructor(
    message: string,
    statusCode = 400,
    code = "invalid_request",
    param: string | null = null,
  ) {
    super(message);
    this.name = "RequestValidationError";
    this.statusCode = statusCode;
    this.type = "invalid_request_error";
    this.code = code;
    this.param = param;
  }
}

function mapReasoningEffort(
  effort: ChatCompletionRequest["reasoning_effort"],
  defaultLevel: ThoughtLevel,
): ThoughtLevel {
  if (!effort) return defaultLevel;
  if (effort === "minimal" || effort === "low") return "low";
  return effort;
}

function extractTextContent(
  content: string | Array<{ type: "text"; text: string }> | null | undefined,
): string {
  if (!content) return "";
  if (typeof content === "string") return content;
  return content.map((p) => p.text).join("");
}

async function resolveImagePart(url: string, config: GatewayConfig): Promise<CanonicalImagePart> {
  if (url.startsWith("data:")) {
    const match = /^data:([^;,]+);base64,([A-Za-z0-9+/=\s]+)$/i.exec(url);
    if (!match) {
      throw new RequestValidationError(
        "Invalid data URI image format",
        400,
        "invalid_request",
        "messages",
      );
    }
    const mimeType = match[1].toLowerCase();
    if (!ALLOWED_IMAGE_MIMES.has(mimeType)) {
      throw new RequestValidationError(
        `Unsupported image MIME type: ${mimeType}`,
        400,
        "invalid_request",
        "messages",
      );
    }
    const rawBase64 = match[2].replace(/\s+/g, "");
    const decoded = Buffer.from(rawBase64, "base64");
    if (decoded.byteLength > config.MAX_IMAGE_BYTES) {
      throw new RequestValidationError(
        `Image payload exceeds MAX_IMAGE_BYTES (${config.MAX_IMAGE_BYTES})`,
        413,
        "payload_too_large",
        "messages",
      );
    }
    return {
      type: "image",
      mimeType,
      data: rawBase64,
      sha256: sha256Hex(decoded),
    };
  }

  const parsedUrl = await assertSafeRemoteUrl(url, config.ALLOW_PRIVATE_IMAGE_URLS);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.IMAGE_FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(parsedUrl.toString(), {
      signal: controller.signal,
      redirect: "error",
    });
    if (!response.ok) {
      throw new RequestValidationError(
        `Failed to fetch remote image: HTTP ${response.status}`,
        400,
        "invalid_request",
        "messages",
      );
    }

    const contentType = (response.headers.get("content-type") ?? "")
      .split(";")[0]
      .trim()
      .toLowerCase();
    if (!ALLOWED_IMAGE_MIMES.has(contentType)) {
      throw new RequestValidationError(
        `Unsupported remote image Content-Type: ${contentType || "unknown"}`,
        400,
        "invalid_request",
        "messages",
      );
    }

    const arrayBuf = await response.arrayBuffer();
    if (arrayBuf.byteLength > config.MAX_IMAGE_BYTES) {
      throw new RequestValidationError(
        `Remote image exceeds MAX_IMAGE_BYTES (${config.MAX_IMAGE_BYTES})`,
        413,
        "payload_too_large",
        "messages",
      );
    }

    const buf = Buffer.from(arrayBuf);
    return {
      type: "image",
      mimeType: contentType,
      data: buf.toString("base64"),
      sha256: sha256Hex(buf),
    };
  } catch (err) {
    if (err instanceof RequestValidationError) throw err;
    throw new RequestValidationError(
      `Failed to fetch remote image: ${err instanceof Error ? err.message : String(err)}`,
      400,
      "invalid_request",
      "messages",
    );
  } finally {
    clearTimeout(timer);
  }
}

/**
 * @purpose Decide whether this turn is a summarisation/compaction request that forbids tool use.
 * @rationale OpenCode's `/compact` sends
 *   "You MUST summarize the conversation above into a structured summary … Do not continue the
 *   task or call tools. Return only the structured summary…" while still attaching every tool.
 *   On a long tool-heavy history the model follows the dominant pattern and answers with a tool
 *   call, and the client then reports `Compaction produced no summary` (verified live: a
 *   1,039-message session returned `finish_reason: "tool_calls"` with 0 output tokens).
 *   Detecting that exact instruction lets the gateway withdraw the tools for that one turn.
 * @param req Parsed request.
 * @returns `true` only when the trailing instruction asks for a summary AND forbids tools.
 * @invariants An explicit caller `tool_choice` always wins; the check only looks at the final user
 *   instruction and requires both halves of the pattern, so ordinary coding turns never match.
 */
export function isSummarizeWithoutToolsRequest(req: ChatCompletionRequest): boolean {
  if (req.tool_choice !== undefined && req.tool_choice !== null) return false;
  const lastUser = [...req.messages].reverse().find((m) => m.role === "user");
  if (!lastUser) return false;
  const text =
    typeof lastUser.content === "string"
      ? lastUser.content
      : (lastUser.content ?? [])
          .filter((p): p is { type: "text"; text: string } => p.type === "text")
          .map((p) => p.text)
          .join("\n");
  if (text.length === 0 || text.length > 8_000) return false;
  const asksForSummary = /\bsummar(y|ise|ize|izing|ising)\b/i.test(text);
  const forbidsTools = /\b(do not|don't|never)\b[^.]{0,40}\b(call|use)\b[^.]{0,20}\btools?\b/i.test(
    text,
  );
  return asksForSummary && forbidsTools;
}

/**
 * @purpose The one-line user turn left behind after a summarisation instruction moves to the
 *   system prompt.
 * @rationale `agy` ignores an instruction that is the last user message on a long history and
 *   answers "I cannot continue without tools" (verified with the tools withdrawn); a short user
 *   nudge plus the full instruction in the system prompt makes it produce the summary instead.
 * @invariants Static text: it must not restate the request, so the client's own wording stays
 *   authoritative and nothing about compaction is revealed in the summary.
 */
const SUMMARIZE_NUDGE = "Follow the system instruction and reply now.";

/**
 * @purpose Read the text of the final canonical user turn, if it is a plain text turn.
 * @rationale Used only to relocate a summarisation instruction from the user turn into the system
 *   prompt for the `withdrawTools` case.
 * @param messages Canonical messages, mutated by the caller after this returns.
 * @returns Joined text of the last user turn, or `null` when the last turn is not user text.
 * @invariants Pure; the last message is not removed here, the caller decides that.
 */
function lastUserInstructionOf(messages: CanonicalMessage[]): string | null {
  const last = messages.at(-1);
  if (last?.role !== "user") return null;
  const text = last.parts
    .filter((p): p is { type: "text"; text: string } => p.type === "text")
    .map((p) => p.text)
    .join("\n");
  return text.length === 0 ? null : text;
}

/**
 * @purpose Normalize a validated OpenAI ChatCompletionRequest into an InternalCanonicalRequest.
 * @param req Parsed ChatCompletionRequest.
 * @param config Gateway configuration.
 * @returns Normalized InternalCanonicalRequest with computed hashes.
 * @throws RequestValidationError or SsrfBlockedError on unsupported/unsafe parameters.
 */
export async function normalizeRequest(
  req: ChatCompletionRequest,
  config: GatewayConfig,
): Promise<InternalCanonicalRequest> {
  if (req.n !== undefined && req.n !== null && req.n > 1) {
    throw new RequestValidationError(
      "n > 1 is not supported by agy acp backend",
      400,
      "unsupported_parameter",
      "n",
    );
  }
  if (req.logprobs === true || (req.top_logprobs !== undefined && req.top_logprobs !== null)) {
    throw new RequestValidationError(
      "logprobs and top_logprobs are not supported by agy acp backend",
      400,
      "unsupported_parameter",
      "logprobs",
    );
  }
  if (req.audio !== undefined || req.modalities?.includes("audio")) {
    throw new RequestValidationError(
      "audio modality is not supported by agy acp backend",
      400,
      "unsupported_parameter",
      "modalities",
    );
  }

  const systemParts: string[] = [];
  const canonicalMessages: CanonicalMessage[] = [];

  for (const msg of req.messages) {
    if (msg.role === "system" || msg.role === "developer") {
      const text = extractTextContent(msg.content);
      if (text.length > 0) systemParts.push(text);
      continue;
    }

    if (msg.role === "user") {
      if (typeof msg.content === "string") {
        canonicalMessages.push({
          role: "user",
          parts: [{ type: "text", text: msg.content }],
        });
      } else {
        const parts: CanonicalContentPart[] = [];
        for (const part of msg.content) {
          if (part.type === "text") {
            parts.push({ type: "text", text: part.text });
          } else {
            parts.push(await resolveImagePart(part.image_url.url, config));
          }
        }
        canonicalMessages.push({ role: "user", parts });
      }
      continue;
    }

    if (msg.role === "assistant") {
      canonicalMessages.push({
        role: "assistant",
        text: extractTextContent(msg.content),
        toolCalls: (msg.tool_calls ?? []).map((tc) => ({
          id: tc.id,
          name: tc.function.name,
          arguments: canonicalizeArguments(tc.function.arguments),
        })),
      });
      continue;
    }

    if (msg.role === "tool") {
      canonicalMessages.push({
        role: "tool",
        toolCallId: msg.tool_call_id,
        content: extractTextContent(msg.content),
      });
    }
  }

  if (canonicalMessages.length === 0) {
    throw new RequestValidationError(
      "At least one non-system message is required",
      400,
      "invalid_request",
      "messages",
    );
  }

  const strippedModel =
    config.MODEL_PREFIX_TO_STRIP && req.model.startsWith(config.MODEL_PREFIX_TO_STRIP)
      ? req.model.slice(config.MODEL_PREFIX_TO_STRIP.length)
      : req.model;

  // `agy` advertises each effort level as its own model id but only accepts the base id plus a
  // separate `thought_level` (verified: `set_config_option(model: "...-low")` silently normalizes
  // to the base id and drops the level). Split the suffix here so a request for
  // `gemini-4-hydrogen-low` runs at low effort instead of the default.
  const suffixLevel = /-(low|medium|high|xhigh)$/i.exec(strippedModel)?.[1]?.toLowerCase() as
    | ThoughtLevel
    | undefined;
  const model = suffixLevel
    ? strippedModel.replace(/-(low|medium|high|xhigh)$/i, "")
    : strippedModel;

  const thoughtLevel = req.reasoning_effort
    ? mapReasoningEffort(req.reasoning_effort, config.DEFAULT_THOUGHT_LEVEL)
    : (suffixLevel ?? config.DEFAULT_THOUGHT_LEVEL);
  const canonicalSystem = systemParts.join("\n\n");
  const canonicalTools: ToolDefinition[] = [...(req.tools ?? [])].sort((a, b) =>
    a.function.name.localeCompare(b.function.name),
  );

  const ignoredParams: string[] = [];
  for (const key of IGNORED_PARAM_KEYS) {
    if (req[key] !== undefined && req[key] !== null) {
      ignoredParams.push(key);
    }
  }

  const stopSequences =
    req.stop === undefined || req.stop === null
      ? []
      : Array.isArray(req.stop)
        ? req.stop
        : [req.stop];

  const maxOutputTokens = req.max_completion_tokens ?? req.max_tokens ?? null;
  // Not configurable on purpose: a summarisation turn that forbids tools must not receive any, or
  // the client reports "Compaction produced no summary" (verified live on a 1,039-message session).
  const withdrawTools = isSummarizeWithoutToolsRequest(req);
  const toolChoice: InternalCanonicalRequest["toolChoice"] = withdrawTools
    ? "none"
    : (req.tool_choice ?? null);

  // A summarisation instruction delivered as the LAST USER TURN is swallowed by a long tool-heavy
  // history: with the tools withdrawn the model answers "I cannot continue without tools" instead
  // of summarising (verified on a 1,033-message replay). Moving the same instruction into the
  // system prompt and leaving a one-line user nudge behind makes it follow the format on `low`
  // effort (4/4 runs, all template headings present, 0 tool calls).
  let effectiveSystem = canonicalSystem;
  if (withdrawTools) {
    const instruction = lastUserInstructionOf(canonicalMessages);
    if (instruction !== null) {
      canonicalMessages.pop();
      effectiveSystem = [canonicalSystem, instruction].filter((t) => t.length > 0).join("\n\n");
      canonicalMessages.push({ role: "user", parts: [{ type: "text", text: SUMMARIZE_NUDGE }] });
    }
  }
  const responseFormat = req.response_format ?? null;

  const configHash = computeConfigHash({
    model,
    thoughtLevel,
    tools: withdrawTools ? [] : canonicalTools,
    toolChoice,
    responseFormat,
  });
  return {
    model,
    thoughtLevel,
    system: effectiveSystem,
    messages: canonicalMessages,
    // Withdrawn for a summarisation turn so `agy` cannot answer with a tool call.
    tools: withdrawTools ? [] : canonicalTools,
    toolChoice,
    responseFormat,
    parallelToolCalls: req.parallel_tool_calls ?? true,
    stopSequences,
    maxOutputTokens,
    stream: req.stream ?? false,
    includeUsage: req.stream_options?.include_usage ?? false,
    ignoredParams,
    configHash,
    systemLines: systemLineHashesOf(effectiveSystem),
    fingerprints: fingerprintMessages(canonicalMessages),
  };
}
