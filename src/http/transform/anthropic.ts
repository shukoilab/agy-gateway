import type { GatewayConfig } from "../../config.js";
import type {
  AnthropicMessageRequest,
  AnthropicStopReason,
  AnthropicUsage,
} from "../../types/anthropic.js";
import type {
  ChatCompletionRequest,
  ChatMessage,
  FinishReason,
  OpenAIUsage,
  ToolChoice,
} from "../../types/openai.js";

/**
 * @purpose Bidirectional translators between Anthropic Messages API v1 and OpenAI Chat Completions API v1.
 * @rationale Reuses the gateway's canonicalization, Pattern C routing, and Reverse-MCP bridge without duplicating ACP transport logic.
 * @invariants Pure functions; preserves tool_call_id parity and exact usage accounting.
 */

function mapThinkingToReasoningEffort(
  thinking: AnthropicMessageRequest["thinking"],
): ChatCompletionRequest["reasoning_effort"] {
  if (!thinking || thinking.type === "disabled") return undefined;
  const budget = thinking.budget_tokens ?? 4096;
  if (budget <= 2048) return "low";
  if (budget <= 8192) return "medium";
  return "high";
}

function mapToolChoice(tc: AnthropicMessageRequest["tool_choice"]): {
  toolChoice: ToolChoice | undefined;
  parallelToolCalls: boolean | undefined;
} {
  if (!tc) return { toolChoice: undefined, parallelToolCalls: undefined };
  if (tc.type === "none") return { toolChoice: "none", parallelToolCalls: undefined };
  if (tc.type === "auto") {
    return {
      toolChoice: "auto",
      parallelToolCalls:
        tc.disable_parallel_tool_use !== undefined ? !tc.disable_parallel_tool_use : undefined,
    };
  }
  if (tc.type === "any") {
    return {
      toolChoice: "required",
      parallelToolCalls:
        tc.disable_parallel_tool_use !== undefined ? !tc.disable_parallel_tool_use : undefined,
    };
  }
  return {
    toolChoice: { type: "function", function: { name: tc.name } },
    parallelToolCalls:
      tc.disable_parallel_tool_use !== undefined ? !tc.disable_parallel_tool_use : undefined,
  };
}

/**
 * @purpose Convert a validated AnthropicMessageRequest into an OpenAI ChatCompletionRequest.
 */
export function anthropicToOpenAIRequest(
  req: AnthropicMessageRequest,
  config: GatewayConfig,
): ChatCompletionRequest {
  const resolvedModel = config.ANTHROPIC_MODEL_ALIASES[req.model] ?? req.model;
  const messages: ChatMessage[] = [];

  if (req.system) {
    const sysText =
      typeof req.system === "string" ? req.system : req.system.map((b) => b.text).join("\n\n");
    if (sysText.length > 0) {
      messages.push({ role: "system", content: sysText });
    }
  }

  for (const msg of req.messages) {
    if (typeof msg.content === "string") {
      messages.push({ role: msg.role, content: msg.content });
      continue;
    }

    if (msg.role === "user") {
      const userParts: Array<
        { type: "text"; text: string } | { type: "image_url"; image_url: { url: string } }
      > = [];

      for (const block of msg.content) {
        if (block.type === "tool_result") {
          const toolText =
            typeof block.content === "string"
              ? block.content
              : (block.content ?? []).map((b) => b.text).join("");
          messages.push({
            role: "tool",
            tool_call_id: block.tool_use_id,
            content: toolText,
          });
        } else if (block.type === "text") {
          userParts.push({ type: "text", text: block.text });
        } else if (block.type === "image") {
          const url =
            block.source.type === "base64"
              ? `data:${block.source.media_type};base64,${block.source.data}`
              : block.source.url;
          userParts.push({ type: "image_url", image_url: { url } });
        }
      }

      if (userParts.length > 0) {
        messages.push({ role: "user", content: userParts });
      }
    } else {
      const textParts: string[] = [];
      const toolCalls: Array<{
        id: string;
        type: "function";
        function: { name: string; arguments: string };
      }> = [];

      for (const block of msg.content) {
        if (block.type === "text") {
          textParts.push(block.text);
        } else if (block.type === "tool_use") {
          toolCalls.push({
            id: block.id,
            type: "function",
            function: {
              name: block.name,
              arguments: JSON.stringify(block.input),
            },
          });
        }
      }

      messages.push({
        role: "assistant",
        content: textParts.length > 0 ? textParts.join("") : null,
        ...(toolCalls.length > 0 ? { tool_calls: toolCalls } : {}),
      });
    }
  }

  const { toolChoice, parallelToolCalls } = mapToolChoice(req.tool_choice);

  return {
    model: resolvedModel,
    messages,
    stream: req.stream ?? false,
    stream_options: req.stream ? { include_usage: true } : undefined,
    max_tokens: req.max_tokens,
    stop: req.stop_sequences,
    temperature: req.temperature,
    top_p: req.top_p,
    user: req.metadata?.user_id,
    reasoning_effort: mapThinkingToReasoningEffort(req.thinking),
    tools: req.tools?.map((t) => ({
      type: "function" as const,
      function: {
        name: t.name,
        description: t.description,
        parameters: t.input_schema,
      },
    })),
    tool_choice: toolChoice,
    parallel_tool_calls: parallelToolCalls,
  };
}

/**
 * @purpose Map OpenAI FinishReason to Anthropic stop_reason.
 */
export function mapOpenAIFinishToAnthropicStopReason(
  finishReason: FinishReason,
  hadStopSequence = false,
): AnthropicStopReason {
  if (finishReason === "tool_calls") return "tool_use";
  if (finishReason === "length") return "max_tokens";
  if (hadStopSequence) return "stop_sequence";
  return "end_turn";
}

/**
 * @purpose Map OpenAIUsage to AnthropicUsage.
 */
export function mapOpenAIUsageToAnthropic(usage: OpenAIUsage): AnthropicUsage {
  const cachedTokens = usage.prompt_tokens_details.cached_tokens;
  return {
    input_tokens: Math.max(0, usage.prompt_tokens - cachedTokens),
    output_tokens: usage.completion_tokens,
    cache_creation_input_tokens: 0,
    cache_read_input_tokens: cachedTokens,
  };
}
