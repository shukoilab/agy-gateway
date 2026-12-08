import type { ServerResponse } from "node:http";
import type { FinishReason, OpenAIToolCall, OpenAIUsage } from "../../types/openai.js";

/**
 * @purpose OpenAI Chat Completions SSE & Usage serializer.
 * @rationale Implements exact wire-format compliance for `chat.completion.chunk`, `delta.reasoning_content`, `delta.tool_calls`, `stream_options.include_usage`, and `[DONE]`.
 * @invariants Emits initial role chunk before any content/thought/tool delta; never writes to a closed/ended ServerResponse.
 */

export interface AcpUsagePayload {
  inputTokens?: number;
  cachedReadTokens?: number;
  outputTokens?: number;
  thoughtTokens?: number;
  totalTokens?: number;
}

/**
 * @purpose Map ACP `result.usage` into OpenAI `usage` using the empirically verified formula (PRD Section 3.1).
 * @param usage Raw ACP usage object (may be undefined on cancelled turns).
 * @returns OpenAI-compliant usage object.
 */
export function mapAcpUsageToOpenAI(usage?: AcpUsagePayload | null): OpenAIUsage {
  const inputTokens = usage?.inputTokens ?? 0;
  const cachedReadTokens = usage?.cachedReadTokens ?? 0;
  const outputTokens = usage?.outputTokens ?? 0;
  const thoughtTokens = usage?.thoughtTokens ?? 0;
  const promptTokens = inputTokens + cachedReadTokens;
  const totalTokens = usage?.totalTokens ?? promptTokens + outputTokens;

  return {
    prompt_tokens: promptTokens,
    completion_tokens: outputTokens,
    total_tokens: totalTokens,
    prompt_tokens_details: {
      cached_tokens: cachedReadTokens,
      audio_tokens: 0,
    },
    completion_tokens_details: {
      reasoning_tokens: thoughtTokens,
      audio_tokens: 0,
    },
  };
}

export class SseWriter {
  private readonly res: ServerResponse;
  private readonly id: string;
  private readonly created: number;
  private readonly model: string;
  private roleEmitted = false;
  private closed = false;
  private deferredHeaders: Record<string, string> | undefined;

  constructor(res: ServerResponse, id: string, created: number, model: string) {
    this.res = res;
    this.id = id;
    this.created = created;
    this.model = model;
  }

  public initHeaders(extraHeaders?: Record<string, string>): void {
    if (this.res.headersSent) return;
    this.deferredHeaders = extraHeaders;
  }

  /**
   * @purpose Send the `200 text/event-stream` head right before the first byte is written.
   * @rationale The head must not be committed eagerly: an upstream failure surfaces as an error
   *   after the first chunk would have been sent, so deferring lets the gateway answer 429
   *   instead of a `200` with an empty stream (verified live against a quota-exhausted turn).
   */
  private ensureHeaders(): void {
    if (this.res.headersSent) return;
    this.res.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
      ...this.deferredHeaders,
    });
  }

  private ensureRoleChunk(): void {
    if (this.roleEmitted || this.closed) return;
    this.roleEmitted = true;
    this.writeChunk({
      choices: [
        {
          index: 0,
          delta: { role: "assistant", content: "" },
          logprobs: null,
          finish_reason: null,
        },
      ],
    });
  }

  public writeThought(text: string): void {
    if (!text || this.closed) return;
    this.ensureRoleChunk();
    this.writeChunk({
      choices: [
        {
          index: 0,
          delta: { reasoning_content: text },
          logprobs: null,
          finish_reason: null,
        },
      ],
    });
  }

  public writeContent(text: string): void {
    if (!text || this.closed) return;
    this.ensureRoleChunk();
    this.writeChunk({
      choices: [
        {
          index: 0,
          delta: { content: text },
          logprobs: null,
          finish_reason: null,
        },
      ],
    });
  }

  public writeToolCalls(toolCalls: OpenAIToolCall[]): void {
    if (toolCalls.length === 0 || this.closed) return;
    this.ensureRoleChunk();
    this.writeChunk({
      choices: [
        {
          index: 0,
          delta: {
            tool_calls: toolCalls.map((tc, index) => ({
              index,
              id: tc.id,
              type: "function",
              function: {
                name: tc.function.name,
                arguments: tc.function.arguments,
              },
            })),
          },
          logprobs: null,
          finish_reason: null,
        },
      ],
    });
  }

  public finish(finishReason: FinishReason, includeUsage: boolean, usage?: OpenAIUsage): void {
    if (this.closed) return;
    this.ensureRoleChunk();
    this.writeChunk({
      choices: [
        {
          index: 0,
          delta: {},
          logprobs: null,
          finish_reason: finishReason,
        },
      ],
    });
    if (includeUsage && usage) {
      this.writeChunk({
        choices: [],
        usage,
      });
    }
    if (!this.res.writableEnded) {
      this.res.write("data: [DONE]\n\n");
      this.res.end();
    }
    this.closed = true;
  }

  /** `true` once the `200` head (or any chunk) reached the socket; an error can no longer retitle it. */
  public get headersCommitted(): boolean {
    return this.res.headersSent;
  }

  /**
   * @purpose Abandon the stream before any byte was written so the caller can send a real error.
   * @invariants Only affects a stream whose head is still uncommitted; a committed stream must use
   *   `failWithError()` instead, or the client would see a truncated `200`.
   */
  public discard(): void {
    if (!this.res.headersSent) this.closed = true;
  }

  /**
   * @purpose Deliver an upstream failure inside an already-committed stream.
   * @param message Safe, non-secret error text; an `error` event is the only signal an OpenAI
   *   streaming client honours after the `200` head was sent (verified against openai 2.54.0's
   *   `Stream.__stream__`, which raises `APIError` on any chunk carrying `error`).
   * @invariants Terminates the stream exactly once and never writes after `[DONE]`.
   */
  public failWithError(message: string, type: string, code: string): void {
    if (this.closed || this.res.writableEnded) return;
    this.writeChunk({ error: { message, type, param: null, code } });
    if (!this.res.writableEnded) this.res.write("data: [DONE]\n\n");
    if (!this.res.writableEnded) this.res.end();
    this.closed = true;
  }

  private writeChunk(payload: Record<string, unknown>): void {
    if (this.closed || this.res.writableEnded || this.res.destroyed) return;
    this.ensureHeaders();
    const chunk = {
      id: this.id,
      object: "chat.completion.chunk",
      created: this.created,
      model: this.model,
      ...payload,
    };
    this.res.write(`data: ${JSON.stringify(chunk)}\n\n`);
  }
}

/**
 * Bound a reported prompt size by the context window `agy` itself advertised.
 * @rationale `agy` 1.5.25 can resolve `session/prompt` with a usage payload whose
 *   `inputTokens + cachedReadTokens` is impossible for the model it is serving: observed live
 *   (session ses 4e434837, model gemini-4-hydrogen) as prompt_tokens 1,627,658 with
 *   cached_tokens 1,493,304 while the same worker tracked `used: 129,175 / size: 1,048,576` in its
 *   own `usage_update`, and while the largest message in the 167-message request was 54,225 chars.
 *   The prefix-sum of the preceding turns in that worker (52,825 → 128,116, 15 distinct prefixes)
 *   equals 1,515,001, i.e. the figure is the cumulative cache volume of the whole session rather
 *   than one request. A per-request probe on the same build (3 turns) reported cached_tokens
 *   1804 then 1886 — never a growing total — so the field is per-request in the normal case and
 *   only this one turn was abnormal. Left unclamped, that number is propagated into API `usage`
 *   and into the `/metrics` counters, so every downstream harness bills 1.6M tokens for one prompt.
 * @param mapped Usage already converted from ACP.
 * @param contextSize Context window advertised for the model; `0`/undefined means unknown.
 * @param contextUsed Tokens the worker itself tracked for this request (`usage_update.used`).
 * @returns The same usage when it fits, otherwise one bounded by `contextSize` with the overflow
 *   itemised under `prompt_tokens_details.impossible_tokens`.
 * @invariants Never invents a value: only shrinks a reported prompt size down to the advertised
 *   window, keeps the cached/un-cached split proportional, and leaves `completion_tokens` alone
 *   (output is not bounded by the input window). Idempotent: a fitting usage is returned as-is
 *   without adding `impossible_tokens`.
 */
export function clampUsageToContext(
  mapped: OpenAIUsage,
  contextSize?: number,
  contextUsed?: number,
): OpenAIUsage {
  if (!contextSize || contextSize <= 0) return mapped;
  const promptTokens = mapped.prompt_tokens;
  if (promptTokens <= contextSize) return mapped;

  // Prefer the worker's own tracker when it is smaller: it is measured per request (`used` in the
  // `usage_update`), while the bogus figure counts the whole session's cache volume.
  const limit =
    typeof contextUsed === "number" && contextUsed > 0 && contextUsed < contextSize
      ? contextUsed
      : contextSize;
  const cached = mapped.prompt_tokens_details.cached_tokens;
  const cacheShare = promptTokens > 0 ? cached / promptTokens : 0;
  return {
    ...mapped,
    prompt_tokens: limit,
    total_tokens: limit + mapped.completion_tokens,
    prompt_tokens_details: {
      ...mapped.prompt_tokens_details,
      cached_tokens: Math.round(limit * cacheShare),
      impossible_tokens: promptTokens - limit,
    },
  };
}
