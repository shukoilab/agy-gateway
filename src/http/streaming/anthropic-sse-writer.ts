import type { ServerResponse } from "node:http";
import type { AnthropicStopReason, AnthropicUsage } from "../../types/anthropic.js";
import type { OpenAIToolCall } from "../../types/openai.js";

/**
 * @purpose Anthropic Messages API SSE serializer (`message_start`, `content_block_start`, `content_block_delta`, `content_block_stop`, `message_delta`, `message_stop`).
 * @rationale Emits exact Anthropic SSE event framing with `event:` and `data:` lines.
 */

export class AnthropicSseWriter {
  private readonly res: ServerResponse;
  private readonly id: string;
  private readonly model: string;
  private deferredHeaders: Record<string, string> | undefined;
  private started = false;
  private closed = false;
  private blockIndex = 0;
  private activeBlockType: "thinking" | "text" | null = null;

  constructor(res: ServerResponse, id: string, model: string) {
    this.res = res;
    this.id = id;
    this.model = model;
  }

  public initHeaders(extraHeaders?: Record<string, string>): void {
    if (this.res.headersSent) return;
    this.deferredHeaders = extraHeaders;
  }

  /**
   * @purpose Send the `200 text/event-stream` head immediately before the first event.
   * @rationale Same contract as the OpenAI writer: a failure detected on the first delta must be
   *   able to answer with a real status code instead of a committed `200` empty stream.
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

  /** `true` once the `200` head reached the socket; an error can no longer retitle it. */
  public get headersCommitted(): boolean {
    return this.res.headersSent;
  }

  /**
   * @purpose Abandon the stream before any event was written so the caller can send a real error.
   * @invariants Only affects a stream whose head is still uncommitted.
   */
  public discard(): void {
    if (!this.res.headersSent) this.closed = true;
  }

  /**
   * @purpose Deliver an upstream failure inside an already-committed stream.
   * @param message Safe, non-secret error text.
   * @invariants Emits one Anthropic `error` event then stops; never writes after a terminal event.
   */
  public failWithError(message: string, type: string): void {
    if (this.closed || this.res.writableEnded) return;
    this.writeEvent("error", { type: "error", error: { type, message } });
    if (!this.res.writableEnded) this.res.end();
    this.closed = true;
  }

  private ensureMessageStart(): void {
    if (this.started || this.closed) return;
    this.started = true;
    this.writeEvent("message_start", {
      type: "message_start",
      message: {
        id: this.id,
        type: "message",
        role: "assistant",
        content: [],
        model: this.model,
        stop_reason: null,
        stop_sequence: null,
        usage: {
          input_tokens: 0,
          output_tokens: 0,
          cache_creation_input_tokens: 0,
          cache_read_input_tokens: 0,
        },
      },
    });
  }

  private closeActiveBlock(): void {
    if (this.activeBlockType === null) return;
    this.writeEvent("content_block_stop", {
      type: "content_block_stop",
      index: this.blockIndex,
    });
    this.blockIndex += 1;
    this.activeBlockType = null;
  }

  public writeThinking(text: string): void {
    if (!text || this.closed) return;
    this.ensureMessageStart();
    if (this.activeBlockType !== "thinking") {
      this.closeActiveBlock();
      this.activeBlockType = "thinking";
      this.writeEvent("content_block_start", {
        type: "content_block_start",
        index: this.blockIndex,
        content_block: { type: "thinking", thinking: "" },
      });
    }
    this.writeEvent("content_block_delta", {
      type: "content_block_delta",
      index: this.blockIndex,
      delta: { type: "thinking_delta", thinking: text },
    });
  }

  public writeText(text: string): void {
    if (!text || this.closed) return;
    this.ensureMessageStart();
    if (this.activeBlockType !== "text") {
      this.closeActiveBlock();
      this.activeBlockType = "text";
      this.writeEvent("content_block_start", {
        type: "content_block_start",
        index: this.blockIndex,
        content_block: { type: "text", text: "" },
      });
    }
    this.writeEvent("content_block_delta", {
      type: "content_block_delta",
      index: this.blockIndex,
      delta: { type: "text_delta", text },
    });
  }

  public writeToolCalls(toolCalls: OpenAIToolCall[]): void {
    if (toolCalls.length === 0 || this.closed) return;
    this.ensureMessageStart();
    this.closeActiveBlock();
    for (const tc of toolCalls) {
      const idx = this.blockIndex;
      this.writeEvent("content_block_start", {
        type: "content_block_start",
        index: idx,
        content_block: {
          type: "tool_use",
          id: tc.id,
          name: tc.function.name,
          input: {},
        },
      });
      this.writeEvent("content_block_delta", {
        type: "content_block_delta",
        index: idx,
        delta: { type: "input_json_delta", partial_json: tc.function.arguments },
      });
      this.writeEvent("content_block_stop", {
        type: "content_block_stop",
        index: idx,
      });
      this.blockIndex += 1;
    }
  }

  public finish(
    stopReason: AnthropicStopReason,
    usage: AnthropicUsage,
    stopSequence: string | null = null,
  ): void {
    if (this.closed) return;
    this.ensureMessageStart();
    this.closeActiveBlock();
    this.writeEvent("message_delta", {
      type: "message_delta",
      delta: {
        stop_reason: stopReason,
        stop_sequence: stopSequence,
      },
      usage: {
        output_tokens: usage.output_tokens,
      },
    });
    this.writeEvent("message_stop", { type: "message_stop" });
    if (!this.res.writableEnded) {
      this.res.end();
    }
    this.closed = true;
  }

  private writeEvent(event: string, data: unknown): void {
    if (this.closed || this.res.writableEnded || this.res.destroyed) return;
    this.ensureHeaders();
    this.res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  }
}
