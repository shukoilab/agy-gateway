import type { ServerResponse } from "node:http";
import type { ModelDescriptor, ModelRegistry } from "../../acp/models.js";

/**
 * @purpose Format ModelDescriptor as an OpenAI `Model` object with all verified metadata flattened to the top level.
 * @rationale The catalogue record (`models.dev`) is a strict superset of the OpenAI `Model` schema plus the metadata this gateway needs (`reasoning_options`, `limit`, `cost`, ...), so it is returned verbatim with the four `Model` keys overlaid. No `x_agy` wrapper: clients read `family`, `reasoning_options`, `limit`, etc. directly.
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
 * @purpose Replace a catalogue record's `reasoning_options` with the effort levels ACP actually
 *   advertises, so the exposed surface matches what requests accept.
 */
function withReasoningOptions(
  raw: Record<string, unknown>,
  levels: ModelDescriptor["allowedThoughtLevels"],
): Record<string, unknown> {
  if (levels.length === 0) return raw;
  const existing = Array.isArray(raw.reasoning_options) ? raw.reasoning_options : [];
  const others = existing.filter(
    (o) => !(o && typeof o === "object" && (o as { type?: unknown }).type === "effort"),
  );
  return { ...raw, reasoning_options: [...others, { type: "effort", values: levels }] };
}

/**
 * @purpose Format ModelDescriptor as an OpenAI `Model` object.
 * @rationale When a `models.dev` record exists it is the source of truth (name, description,
 *   family, modalities, limit, cost, ...), with `id`/`object`/`created`/`owned_by` overlaid so the
 *   object still satisfies the OpenAI `Model` schema. Without a record, a minimal object is built
 *   from ACP plus whatever the registry knows.
 */
function toOpenAIModel(m: ModelDescriptor, catalogRaw?: Record<string, unknown>) {
  const base: Record<string, unknown> = catalogRaw
    ? withReasoningOptions({ ...catalogRaw }, m.allowedThoughtLevels)
    : {
        id: m.id,
        name: m.name,
        ...(m.description !== undefined ? { description: m.description } : {}),
        reasoning: m.allowedThoughtLevels.length > 0,
        ...(m.allowedThoughtLevels.length > 0
          ? { reasoning_options: [{ type: "effort", values: m.allowedThoughtLevels }] }
          : {}),
        ...(m.contextWindow !== undefined ? { limit: { context: m.contextWindow } } : {}),
      };

  return {
    ...base,
    id: m.id,
    name: m.name,
    object: "model" as const,
    created: Math.floor(resolveCreatedMs(m) / 1000),
    owned_by: "antigravity",
  };
}

/**
 * @purpose Format ModelDescriptor as an Anthropic `ModelInfo` object.
 * @rationale Aligns with Anthropic's `ModelInfo` schema while carrying the verified `models.dev`
 *   metadata at the top level (no `x_agy` wrapper), mirroring the OpenAI shape.
 */
function toAnthropicModel(m: ModelDescriptor, catalogRaw?: Record<string, unknown>) {
  const maxInputTokens = m.contextWindow ?? m.catalog?.contextLimit;
  const maxTokens = m.catalog?.outputLimit;
  const inputModalities = m.catalog?.modalities?.input;

  const base: Record<string, unknown> = catalogRaw
    ? withReasoningOptions({ ...catalogRaw }, m.allowedThoughtLevels)
    : {};

  return {
    ...base,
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
