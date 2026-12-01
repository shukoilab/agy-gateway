import type { ServerResponse } from "node:http";
import type { ModelRegistry } from "../../acp/models.js";

/**
 * @purpose Handle `GET /v1/models` and `GET /v1/models/:model` backed by live `agy` configOptions.
 */
export function handleListModels(res: ServerResponse, registry: ModelRegistry): void {
  const models = registry.listModels().map((m) => ({
    id: m.id,
    object: "model",
    created: 1700000000,
    owned_by: "antigravity",
  }));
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
): void {
  const model = registry.getModel(modelId);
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
  res.end(
    JSON.stringify({
      id: model.id,
      object: "model",
      created: 1700000000,
      owned_by: "antigravity",
    }),
  );
}

/**
 * @purpose Handle Anthropic-shaped `GET /v1/models` when `anthropic-version` header is present.
 */
export function handleListAnthropicModels(res: ServerResponse, registry: ModelRegistry): void {
  const models = registry.listModels().map((m) => ({
    type: "model",
    id: m.id,
    display_name: m.name,
    created_at: "2026-01-01T00:00:00Z",
  }));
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
): void {
  const model = registry.getModel(modelId);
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
    JSON.stringify({
      type: "model",
      id: model.id,
      display_name: model.name,
      created_at: "2026-01-01T00:00:00Z",
    }),
  );
}
