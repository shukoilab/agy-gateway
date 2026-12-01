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

  constructor(res: ServerResponse, id: string, created: number, model: string) {
    this.res = res;
    this.id = id;
    this.created = created;
    this.model = model;
  }

  public initHeaders(extraHeaders?: Record<string, string>): void {
    if (this.res.headersSent) return;
    this.res.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
      ...extraHeaders,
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

  private writeChunk(payload: Record<string, unknown>): void {
    if (this.closed || this.res.writableEnded || this.res.destroyed) return;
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
