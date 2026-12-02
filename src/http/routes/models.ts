import type { ServerResponse } from "node:http";
import type { ModelDescriptor, ModelRegistry } from "../../acp/models.js";

/**
 * @purpose Format ModelDescriptor as an OpenAI `Model` object (`id`, `object`, `created`, `owned_by`) with ACP-verified metadata in `x_agy`.
 * @rationale OpenAI's official `Model` schema (`openai/resources/models.d.ts`) does not define top-level `supported_reasoning_efforts` or `context_window`; placing ACP metadata under `x_agy` keeps the standard schema clean while preserving live capabilities.
 */
function toOpenAIModel(m: ModelDescriptor) {
  return {
    id: m.id,
    object: "model" as const,
    created: 1700000000,
    owned_by: "antigravity",
    x_agy: {
      thought_levels: m.allowedThoughtLevels,
      ...(m.contextWindow !== undefined ? { context_window: m.contextWindow } : {}),
    },
  };
}

/**
 * @purpose Format ModelDescriptor as an Anthropic `ModelInfo` object (`type`, `id`, `display_name`, `created_at`, `max_input_tokens`, `capabilities.effort`).
 * @rationale Aligns directly with Anthropic's `ModelInfo` / `EffortCapability` schema; omits `max_tokens` (max output tokens) because `agy acp` does not advertise output token limits.
 */
function toAnthropicModel(m: ModelDescriptor) {
  return {
    type: "model" as const,
    id: m.id,
    display_name: m.name,
    created_at: "2026-01-01T00:00:00Z",
    ...(m.contextWindow !== undefined ? { max_input_tokens: m.contextWindow } : {}),
    capabilities: {
      effort: {
        supported: m.allowedThoughtLevels.length > 0,
        low: { supported: m.allowedThoughtLevels.includes("low") },
        medium: { supported: m.allowedThoughtLevels.includes("medium") },
        high: { supported: m.allowedThoughtLevels.includes("high") },
        xhigh: { supported: m.allowedThoughtLevels.includes("xhigh") },
      },
    },
  };
}

/**
 * @purpose Handle `GET /v1/models` and `GET /v1/models/:model` backed by live `agy` configOptions.
 */
export function handleListModels(res: ServerResponse, registry: ModelRegistry): void {
  const models = registry.listModels().map(toOpenAIModel);
  res.writeHead(200, { "Content-Type": "application/json" });
  res.end(
    JSON.stringify({
      object: "list",
      data: models,
    }),
  );
}

export function handleGetModel(
  res: ServerResponse,
  registry: ModelRegistry,
  modelId: string,
  aliases: Record<string, string> = {},
): void {
  const resolvedId = aliases[modelId] ?? modelId;
  const model = registry.getModel(resolvedId);
  if (!model) {
    res.writeHead(404, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        error: {
          message: `The model '${modelId}' does not exist`,
          type: "invalid_request_error",
          param: "model",
          code: "model_not_found",
        },
      }),
    );
    return;
  }

  res.writeHead(200, { "Content-Type": "application/json" });
  res.end(JSON.stringify(toOpenAIModel(model)));
}

/**
 * @purpose Handle Anthropic-shaped `GET /v1/models` when `anthropic-version` header is present.
 */
export function handleListAnthropicModels(res: ServerResponse, registry: ModelRegistry): void {
  const models = registry.listModels().map(toAnthropicModel);
  res.writeHead(200, { "Content-Type": "application/json" });
  res.end(
    JSON.stringify({
      data: models,
      has_more: false,
      first_id: models[0]?.id ?? null,
      last_id: models[models.length - 1]?.id ?? null,
    }),
  );
}

/**
 * @purpose Handle Anthropic-shaped `GET /v1/models/:id` when `anthropic-version` header is present.
 */
export function handleGetAnthropicModel(
  res: ServerResponse,
  registry: ModelRegistry,
  modelId: string,
  aliases: Record<string, string> = {},
): void {
  const resolvedId = aliases[modelId] ?? modelId;
  const model = registry.getModel(resolvedId);
  if (!model) {
    res.writeHead(404, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        type: "error",
        error: {
          type: "not_found_error",
          message: `The model '${modelId}' does not exist`,
        },
      }),
    );
    return;
  }

  res.writeHead(200, { "Content-Type": "application/json" });
  res.end(JSON.stringify(toAnthropicModel(model)));
}
