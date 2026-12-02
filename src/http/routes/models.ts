import type { ServerResponse } from "node:http";
import type { ModelDescriptor, ModelRegistry } from "../../acp/models.js";

/**
 * @purpose Format ModelDescriptor as an OpenAI `Model` object (`id`, `object`, `created`, `owned_by`) with ACP-verified metadata in `x_agy`.
 * @rationale OpenAI's official `Model` schema (`openai/resources/models.d.ts`) does not define top-level `supported_reasoning_efforts` or `context_window`; placing ACP metadata under `x_agy` keeps the standard schema clean while preserving live capabilities.
 */
const PROCESS_BOOT_MS = Date.now();

function resolveCreatedMs(m: ModelDescriptor): number {
  if (m.catalog?.releaseDate) {
    const parsed = Date.parse(m.catalog.releaseDate);
    if (Number.isFinite(parsed)) return parsed;
  }
  return PROCESS_BOOT_MS;
}

/**
 * @purpose Format ModelDescriptor as a strictly standard OpenAI `Model` object (`id`, `object`, `created`, `owned_by`).
 * @rationale OpenAI's official `Model` schema (`openai/resources/models.d.ts`) defines only `id`, `object`, `created`, `owned_by`.
 */
function toOpenAIModel(m: ModelDescriptor, catalogRaw?: Record<string, unknown>) {
  return {
    id: m.id,
    object: "model" as const,
    created: Math.floor(resolveCreatedMs(m) / 1000),
    owned_by: "antigravity",
    // `models.dev` records do not satisfy the OpenAI `Model` schema (`object`/`owned_by` are
    // missing), so they are attached as extension metadata instead of replacing the model object.
    ...(catalogRaw !== undefined ? { x_agy: catalogRaw } : {}),
  };
}

/**
 * @purpose Format ModelDescriptor as an Anthropic `ModelInfo` object (`type`, `id`, `display_name`, `created_at`, `max_input_tokens`, `max_tokens`, `capabilities`).
 * @rationale Aligns directly with Anthropic's `ModelInfo` schema; omits fields not verified from ACP or `models.dev`.
 */
function toAnthropicModel(m: ModelDescriptor, catalogRaw?: Record<string, unknown>) {
  const maxInputTokens = m.contextWindow ?? m.catalog?.contextLimit;
  const maxTokens = m.catalog?.outputLimit;
  const inputModalities = m.catalog?.modalities?.input;

  return {
    type: "model" as const,
    id: m.id,
    display_name: m.name,
    created_at: new Date(resolveCreatedMs(m)).toISOString(),
    ...(maxInputTokens !== undefined ? { max_input_tokens: maxInputTokens } : {}),
    ...(maxTokens !== undefined ? { max_tokens: maxTokens } : {}),
    capabilities: {
      effort: {
        supported: m.allowedThoughtLevels.length > 0,
        low: { supported: m.allowedThoughtLevels.includes("low") },
        medium: { supported: m.allowedThoughtLevels.includes("medium") },
        high: { supported: m.allowedThoughtLevels.includes("high") },
        xhigh: { supported: m.allowedThoughtLevels.includes("xhigh") },
      },
      ...(inputModalities !== undefined
        ? {
            image_input: { supported: inputModalities.includes("image") },
            pdf_input: { supported: inputModalities.includes("pdf") },
          }
        : {}),
      ...(m.catalog?.structuredOutput !== undefined
        ? { structured_outputs: { supported: m.catalog.structuredOutput } }
        : {}),
    },
    // Same rationale as the OpenAI shape: keep `ModelInfo` conforming and expose the raw
    // `models.dev` record under an extension key.
    ...(catalogRaw !== undefined ? { x_agy: catalogRaw } : {}),
  };
}

/**
 * @purpose Handle `GET /v1/models` (ACP-first: verbatim `models.dev` entry when matched, default OpenAI `Model` otherwise).
 */
export function handleListModels(res: ServerResponse, registry: ModelRegistry): void {
  const catalog = registry.getCatalog();
  const models = registry
    .listModels()
    .map((m) => toOpenAIModel(m, catalog?.getRawModelEntry(m.id)));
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
  res.end(JSON.stringify(toOpenAIModel(model, registry.getCatalog()?.getRawModelEntry(model.id))));
}

/**
 * @purpose Handle Anthropic-shaped `GET /v1/models` (ACP-first: verbatim `models.dev` entry when matched, default Anthropic `ModelInfo` otherwise).
 */
export function handleListAnthropicModels(res: ServerResponse, registry: ModelRegistry): void {
  const catalog = registry.getCatalog();
  const models = registry
    .listModels()
    .map((m) => toAnthropicModel(m, catalog?.getRawModelEntry(m.id)));
  res.writeHead(200, { "Content-Type": "application/json" });
  res.end(
    JSON.stringify({
      data: models,
      has_more: false,
      first_id: (models[0] as { id?: string } | undefined)?.id ?? null,
      last_id: (models[models.length - 1] as { id?: string } | undefined)?.id ?? null,
    }),
  );
}

/**
 * @purpose Handle Anthropic-shaped `GET /v1/models/:id` (ACP-first: verbatim `models.dev` entry when matched, default Anthropic `ModelInfo` otherwise).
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
  res.end(
    JSON.stringify(toAnthropicModel(model, registry.getCatalog()?.getRawModelEntry(model.id))),
  );
}
