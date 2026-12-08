import { z } from "zod";

/**
 * @purpose Zod schemas and TypeScript types for OpenAI Chat Completions API v1.
 * @rationale Enforces strict boundary validation while accepting and tracking silently-ignored OpenAI parameters.
 * @invariants Zero `any` types; all unknown/unsupported parameters are explicitly typed or rejected per PRD Section 6.2.
 */

export const TOOL_NAME_REGEX = /^[a-zA-Z0-9_-]{1,64}$/;

export const textPartSchema = z.object({
  type: z.literal("text"),
  text: z.string(),
});

export const imageUrlPartSchema = z.object({
  type: z.literal("image_url"),
  image_url: z.object({
    url: z.string().min(1),
    detail: z.enum(["auto", "low", "high"]).optional(),
  }),
});

export const contentPartSchema = z.discriminatedUnion("type", [textPartSchema, imageUrlPartSchema]);

export const toolCallSchema = z.object({
  id: z.string().min(1),
  type: z.literal("function"),
  function: z.object({
    name: z.string().regex(TOOL_NAME_REGEX, "Tool name must match ^[a-zA-Z0-9_-]{1,64}$"),
    arguments: z.string(),
  }),
});

export const systemMessageSchema = z.object({
  role: z.enum(["system", "developer"]),
  content: z.union([z.string(), z.array(textPartSchema)]),
  name: z.string().nullable().optional(),
});

export const userMessageSchema = z.object({
  role: z.literal("user"),
  content: z.union([z.string(), z.array(contentPartSchema)]),
  name: z.string().nullable().optional(),
});

export const assistantMessageSchema = z.object({
  role: z.literal("assistant"),
  content: z
    .union([z.string(), z.array(textPartSchema)])
    .nullable()
    .optional(),
  tool_calls: z.array(toolCallSchema).optional(),
  refusal: z.string().nullable().optional(),
  name: z.string().nullable().optional(),
});

export const toolMessageSchema = z.object({
  role: z.literal("tool"),
  tool_call_id: z.string().min(1),
  content: z.union([z.string(), z.array(textPartSchema)]),
});

export const chatMessageSchema = z.union([
  systemMessageSchema,
  userMessageSchema,
  assistantMessageSchema,
  toolMessageSchema,
]);

export const toolDefinitionSchema = z.object({
  type: z.literal("function"),
  function: z.object({
    name: z.string().regex(TOOL_NAME_REGEX, "Tool name must match ^[a-zA-Z0-9_-]{1,64}$"),
    description: z.string().optional(),
    parameters: z.record(z.string(), z.unknown()).optional(),
    strict: z.boolean().optional(),
  }),
});

export const toolChoiceSchema = z.union([
  z.enum(["none", "auto", "required"]),
  z.object({
    type: z.literal("function"),
    function: z.object({
      name: z.string().regex(TOOL_NAME_REGEX),
    }),
  }),
]);

export const responseFormatSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("text") }),
  z.object({ type: z.literal("json_object") }),
  z.object({
    type: z.literal("json_schema"),
    json_schema: z.object({
      name: z.string().min(1),
      description: z.string().optional(),
      schema: z.record(z.string(), z.unknown()).optional(),
      strict: z.boolean().nullable().optional(),
    }),
  }),
]);

export const chatCompletionRequestSchema = z.object({
  model: z.string().min(1),
  messages: z.array(chatMessageSchema).min(1),
  stream: z.boolean().optional().default(false),
  stream_options: z
    .object({
      include_usage: z.boolean().optional(),
    })
    .nullable()
    .optional(),
  tools: z.array(toolDefinitionSchema).optional(),
  tool_choice: toolChoiceSchema.optional(),
  parallel_tool_calls: z.boolean().optional(),
  reasoning_effort: z.enum(["minimal", "low", "medium", "high", "xhigh"]).optional(),
  stop: z
    .union([z.string().min(1), z.array(z.string().min(1)).max(4)])
    .nullable()
    .optional(),
  max_tokens: z.number().int().positive().nullable().optional(),
  max_completion_tokens: z.number().int().positive().nullable().optional(),
  response_format: responseFormatSchema.optional(),
  n: z.number().int().positive().nullable().optional(),
  logprobs: z.boolean().nullable().optional(),
  top_logprobs: z.number().int().min(0).nullable().optional(),
  audio: z.unknown().optional(),
  modalities: z.array(z.string()).optional(),
  // Silently ignored OpenAI parameters
  temperature: z.number().nullable().optional(),
  top_p: z.number().nullable().optional(),
  seed: z.number().int().nullable().optional(),
  presence_penalty: z.number().nullable().optional(),
  frequency_penalty: z.number().nullable().optional(),
  user: z.string().nullable().optional(),
  prompt_cache_key: z.string().nullable().optional(),
  metadata: z.record(z.string(), z.string()).nullable().optional(),
  store: z.boolean().nullable().optional(),
  service_tier: z.string().nullable().optional(),
});

export type ChatCompletionRequest = z.infer<typeof chatCompletionRequestSchema>;
export type ChatMessage = z.infer<typeof chatMessageSchema>;
export type ToolDefinition = z.infer<typeof toolDefinitionSchema>;
export type ToolChoice = z.infer<typeof toolChoiceSchema>;
export type ResponseFormat = z.infer<typeof responseFormatSchema>;

export interface OpenAIUsage {
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
  prompt_tokens_details: {
    cached_tokens: number;
    audio_tokens: number;
    /** Prompt tokens `agy` reported above the context window it advertised; never sent as a real prompt. */
    impossible_tokens?: number;
  };
  completion_tokens_details: {
    reasoning_tokens: number;
    audio_tokens: number;
  };
}

export interface OpenAIToolCall {
  id: string;
  type: "function";
  function: {
    name: string;
    arguments: string;
  };
}

export type FinishReason = "stop" | "length" | "tool_calls" | "content_filter";
