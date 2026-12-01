import { z } from "zod";
import { TOOL_NAME_REGEX } from "./openai.js";

/**
 * @purpose Zod schemas and TypeScript types for Anthropic Messages API v1 (`POST /v1/messages`).
 * @rationale Enforces strict boundary validation for Anthropic content blocks, tools, tool_choice, and required `max_tokens`.
 * @invariants Zero `any` types; validates all union variants deterministically.
 */

export const anthropicTextBlockSchema = z.object({
  type: z.literal("text"),
  text: z.string(),
});

export const anthropicImageBlockSchema = z.object({
  type: z.literal("image"),
  source: z.discriminatedUnion("type", [
    z.object({
      type: z.literal("base64"),
      media_type: z.enum(["image/png", "image/jpeg", "image/webp", "image/gif"]),
      data: z.string().min(1),
    }),
    z.object({
      type: z.literal("url"),
      url: z.string().min(1),
    }),
  ]),
});

export const anthropicToolUseBlockSchema = z.object({
  type: z.literal("tool_use"),
  id: z.string().min(1),
  name: z.string().regex(TOOL_NAME_REGEX),
  input: z.record(z.string(), z.unknown()),
});

export const anthropicToolResultBlockSchema = z.object({
  type: z.literal("tool_result"),
  tool_use_id: z.string().min(1),
  content: z.union([z.string(), z.array(anthropicTextBlockSchema)]).optional(),
  is_error: z.boolean().optional(),
});

export const anthropicThinkingBlockSchema = z.object({
  type: z.literal("thinking"),
  thinking: z.string(),
});

export const anthropicContentBlockSchema = z.discriminatedUnion("type", [
  anthropicTextBlockSchema,
  anthropicImageBlockSchema,
  anthropicToolUseBlockSchema,
  anthropicToolResultBlockSchema,
  anthropicThinkingBlockSchema,
]);

export const anthropicMessageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.union([z.string(), z.array(anthropicContentBlockSchema)]),
});

export const anthropicToolSchema = z.object({
  name: z.string().regex(TOOL_NAME_REGEX, "Tool name must match ^[a-zA-Z0-9_-]{1,64}$"),
  description: z.string().optional(),
  input_schema: z.record(z.string(), z.unknown()),
});

export const anthropicToolChoiceSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("auto"), disable_parallel_tool_use: z.boolean().optional() }),
  z.object({ type: z.literal("any"), disable_parallel_tool_use: z.boolean().optional() }),
  z.object({ type: z.literal("none") }),
  z.object({
    type: z.literal("tool"),
    name: z.string().regex(TOOL_NAME_REGEX),
    disable_parallel_tool_use: z.boolean().optional(),
  }),
]);

export const anthropicMessageRequestSchema = z.object({
  model: z.string().min(1),
  max_tokens: z.number().int().positive(),
  messages: z.array(anthropicMessageSchema).min(1),
  system: z.union([z.string(), z.array(anthropicTextBlockSchema)]).optional(),
  temperature: z.number().optional(),
  top_p: z.number().optional(),
  top_k: z.number().int().optional(),
  stop_sequences: z.array(z.string().min(1)).max(4).optional(),
  stream: z.boolean().optional().default(false),
  tools: z.array(anthropicToolSchema).optional(),
  tool_choice: anthropicToolChoiceSchema.optional(),
  metadata: z.object({ user_id: z.string().optional() }).optional(),
  thinking: z
    .object({
      type: z.enum(["enabled", "disabled"]),
      budget_tokens: z.number().int().positive().optional(),
    })
    .optional(),
});

export type AnthropicMessageRequest = z.infer<typeof anthropicMessageRequestSchema>;
export type AnthropicStopReason = "end_turn" | "max_tokens" | "tool_use" | "stop_sequence";

export interface AnthropicUsage {
  input_tokens: number;
  output_tokens: number;
  cache_creation_input_tokens: number;
  cache_read_input_tokens: number;
}
