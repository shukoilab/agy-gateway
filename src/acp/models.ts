import type { ThoughtLevel } from "../types/canonical.js";
import type { CatalogModelMetadata, ModelsDevCatalog } from "./catalog.js";

/**
 * @purpose Dynamic model & `thought_level` registry populated from live `agy acp` `configOptions` and enriched from `models.dev`.
 * @rationale Avoids hardcoding model IDs or thinking levels; clamps `reasoning_effort` to each model's live advertised values.
 * @invariants Thread-safe in single-threaded Node.js event loop; O(1) model lookup.
 */

export interface ModelDescriptor {
  id: string;
  name: string;
  description?: string;
  allowedThoughtLevels: ThoughtLevel[];
  contextWindow?: number;
  catalog?: CatalogModelMetadata;
}

export interface RawConfigOption {
  id?: string;
  currentValue?: unknown;
  options?: Array<{
    value?: unknown;
    name?: string;
    description?: string;
  }>;
}

const KNOWN_THOUGHT_LEVELS = new Set<ThoughtLevel>(["low", "medium", "high", "xhigh"]);

export class ModelRegistry {
  private readonly models = new Map<string, ModelDescriptor>();
  private catalog: ModelsDevCatalog | null = null;

  public setCatalog(catalog: ModelsDevCatalog): void {
    this.catalog = catalog;
    this.enrichAllFromCatalog();
  }

  public getCatalog(): ModelsDevCatalog | null {
    return this.catalog;
  }

  public enrichAllFromCatalog(): void {
    if (!this.catalog) return;
    for (const descriptor of this.models.values()) {
      const match = this.catalog.lookup(descriptor.id);
      if (match) {
        descriptor.catalog = match;
      }
    }
  }

  /**
   * @purpose Update registry from `configOptions` returned by `session/new` or `session/set_config_option`.
   * @param configOptions Raw `configOptions` array from ACP response.
   */
  public updateFromConfigOptions(configOptions: unknown): void {
    if (!Array.isArray(configOptions)) return;

    let thoughtLevels: ThoughtLevel[] = ["low", "medium", "high"];
    const thoughtOpt = (configOptions as RawConfigOption[]).find((c) => c.id === "thought_level");
    if (thoughtOpt && Array.isArray(thoughtOpt.options)) {
      const parsed = thoughtOpt.options
        .map((o) => String(o.value ?? ""))
        .filter((v): v is ThoughtLevel => KNOWN_THOUGHT_LEVELS.has(v as ThoughtLevel));
      if (parsed.length > 0) {
        thoughtLevels = parsed;
      }
    }

    const modelOpt = (configOptions as RawConfigOption[]).find((c) => c.id === "model");
    if (modelOpt && Array.isArray(modelOpt.options)) {
      for (const opt of modelOpt.options) {
        const id = typeof opt.value === "string" ? opt.value : "";
        if (!id) continue;
        const existing = this.models.get(id);
        this.models.set(id, {
          id,
          name: opt.name ?? id,
          description: opt.description,
          allowedThoughtLevels: existing?.allowedThoughtLevels ?? thoughtLevels,
          contextWindow: existing?.contextWindow,
          catalog: this.catalog?.lookup(id) ?? existing?.catalog,
        });
      }
      if (typeof modelOpt.currentValue === "string") {
        const current = this.models.get(modelOpt.currentValue);
        if (current) {
          current.allowedThoughtLevels = thoughtLevels;
        }
      }
    }
  }

  public hasModel(id: string): boolean {
    return this.models.size === 0 || this.models.has(id);
  }

  public getModel(id: string): ModelDescriptor | undefined {
    return this.models.get(id);
  }

  public listModels(): ModelDescriptor[] {
    return Array.from(this.models.values());
  }

  /**
   * @purpose Record observed context window size from ACP `usage_update.size` for a model.
   * @param modelId Target model ID.
   * @param contextSize Observed context window size in tokens.
   */
  public updateContextWindow(modelId: string, contextSize: number): void {
    if (!Number.isFinite(contextSize) || contextSize <= 0) return;
    const descriptor = this.models.get(modelId);
    if (descriptor) {
      descriptor.contextWindow = contextSize;
    }
  }

  /**
   * @purpose Clamp a requested ThoughtLevel to the model's live allowed values.
   * @param modelId Target model ID.
   * @param requested Requested ThoughtLevel.
   * @returns Clamped ThoughtLevel.
   */
  public clampThoughtLevel(modelId: string, requested: ThoughtLevel): ThoughtLevel {
    const descriptor = this.models.get(modelId);
    const allowed = descriptor?.allowedThoughtLevels;
    if (!allowed || allowed.length === 0) return requested;
    if (allowed.includes(requested)) return requested;

    const order: ThoughtLevel[] = ["low", "medium", "high", "xhigh"];
    const reqIdx = order.indexOf(requested);
    for (let i = reqIdx - 1; i >= 0; i--) {
      if (allowed.includes(order[i])) return order[i];
    }
    return allowed[0];
  }
}
