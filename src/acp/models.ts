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

/** ACP `session/new` result carries the authoritative model list under `models`. */
export interface RawSessionModels {
  availableModels?: Array<{ modelId?: unknown; name?: unknown }>;
  currentModelId?: unknown;
}

const KNOWN_THOUGHT_LEVELS = new Set<ThoughtLevel>(["low", "medium", "high", "xhigh"]);
const EFFORT_SUFFIX_RE = /-(low|medium|high|xhigh)$/i;
const THOUGHT_ORDER: ThoughtLevel[] = ["low", "medium", "high", "xhigh"];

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
        this.upsertModel(id, opt.name ?? id, opt.description, thoughtLevels);
      }
      if (typeof modelOpt.currentValue === "string") {
        const current = this.models.get(modelOpt.currentValue);
        if (current) {
          current.allowedThoughtLevels = thoughtLevels;
        }
      }
    }
  }

  /**
   * @purpose Register the authoritative model list advertised by ACP `session/new`.
   * @rationale `configOptions.model.options` advertises a single legacy alias while
   *   `session/new.result.models.availableModels` lists every real id (verified against `agy`
   *   1.5.21: four hydrogen effort variants). Effort variants are collapsed onto their base id and
   *   aggregated into `allowedThoughtLevels`, because clients treat one model + `reasoning_effort`
   *   as the selectable surface (the shape `/v1/models` must expose).
   * @param raw The `models` object from the `session/new` result.
   */
  public updateFromSessionModels(raw: unknown): void {
    if (!raw || typeof raw !== "object") return;
    const models = raw as RawSessionModels;
    if (!Array.isArray(models.availableModels)) return;

    // Aggregate effort levels per base id first: a base is upserted once, and its first sighting
    // (e.g. `-high`) would otherwise capture only that one level.
    const byBase = new Map<
      string,
      { name: string; levels: Set<ThoughtLevel>; firstSeed: string | undefined }
    >();
    for (const entry of models.availableModels) {
      const id = typeof entry?.modelId === "string" ? entry.modelId : "";
      if (!id) continue;
      const base = this.baseModelId(id);
      const suffixRaw = EFFORT_SUFFIX_RE.exec(id)?.[1]?.toLowerCase();
      const suffix =
        suffixRaw && KNOWN_THOUGHT_LEVELS.has(suffixRaw as ThoughtLevel)
          ? (suffixRaw as ThoughtLevel)
          : undefined;
      const existing = byBase.get(base);
      const rawName = typeof entry?.name === "string" && entry.name ? entry.name : "";
      const displayName = rawName ? this.baseDisplayName(rawName, suffix) : "";
      if (!existing) {
        byBase.set(base, {
          name: displayName || base,
          levels: new Set(suffix ? [suffix] : []),
          firstSeed: suffix,
        });
      } else {
        if (!existing.name || existing.name === base) existing.name = displayName || existing.name;
        if (suffix) existing.levels.add(suffix);
      }
    }

    for (const [base, info] of byBase) {
      const levels = info.levels.size > 0 ? THOUGHT_ORDER.filter((l) => info.levels.has(l)) : [];
      this.upsertModel(
        base,
        info.name || base,
        undefined,
        levels.length > 0 ? levels : [...THOUGHT_ORDER],
      );
    }
  }

  private baseDisplayName(name: string, suffix: string | undefined): string {
    if (!suffix) return name;
    // "Gemini 4 Hydrogen (Low)" -> "Gemini 4 Hydrogen"; the level is advertised via reasoning_options.
    const stripped = name.replace(/\s*\([^)]*\)\s*$/, "").trim();
    return stripped || name;
  }

  /**
   * @purpose Derive a model's advertised effort levels from its `-low|-medium|-high|-xhigh` suffix.
   * @rationale `agy` exposes each effort level as a distinct model id but `set_config_option(model)`
   *   ignores the suffix (verified: `gemini-4-hydrogen-low` silently normalizes to
   *   `gemini-4-hydrogen`), so the level must be applied via `thought_level` instead.
   * @returns Order-preserving effort levels the base model accepts.
   */
  public effortLevelsFor(modelId: string): ThoughtLevel[] {
    const base = this.baseModelId(modelId);
    const levels = new Set<ThoughtLevel>();
    const siblingMatch = EFFORT_SUFFIX_RE.exec(modelId)?.[1]?.toLowerCase();
    if (siblingMatch && KNOWN_THOUGHT_LEVELS.has(siblingMatch as ThoughtLevel)) {
      levels.add(siblingMatch as ThoughtLevel);
    }
    for (const id of this.models.keys()) {
      if (this.baseModelId(id) !== base) continue;
      const suffix = EFFORT_SUFFIX_RE.exec(id)?.[1]?.toLowerCase();
      if (suffix && KNOWN_THOUGHT_LEVELS.has(suffix as ThoughtLevel)) {
        levels.add(suffix as ThoughtLevel);
      }
    }
    if (levels.size === 0) return [...THOUGHT_ORDER];
    return THOUGHT_ORDER.filter((l) => levels.has(l));
  }

  /**
   * @purpose Strip a `-low|-medium|-high|-xhigh` effort suffix from an ACP model id.
   * @returns The base model id accepted by `session/set_config_option`.
   */
  public baseModelId(modelId: string): string {
    return modelId.replace(EFFORT_SUFFIX_RE, "");
  }

  /**
   * @purpose Split a requested model id into the ACP base model id and its effort level.
   * @rationale A client may request `gemini-4-hydrogen-low`; ACP accepts only the base id plus a
   *   separate `thought_level`, so the suffix is translated here instead of being sent verbatim.
   * @param requested Model id from the request (after any prefix strip / alias resolution).
   * @returns `model` as advertised by ACP and the suffix-derived level (`null` when absent).
   */
  public splitModelId(requested: string): { model: string; effort: ThoughtLevel | null } {
    const suffix = EFFORT_SUFFIX_RE.exec(requested)?.[1]?.toLowerCase();
    if (suffix && KNOWN_THOUGHT_LEVELS.has(suffix as ThoughtLevel)) {
      return { model: this.baseModelId(requested), effort: suffix as ThoughtLevel };
    }
    return { model: requested, effort: null };
  }

  /**
   * @purpose Resolve a client-supplied model id to a known descriptor, tolerating effort suffixes.
   */
  public resolveModelId(requested: string): string | undefined {
    if (this.models.has(requested)) return requested;
    const base = this.baseModelId(requested);
    if (base !== requested && this.models.has(base)) return base;
    return undefined;
  }

  private upsertModel(
    id: string,
    name: string,
    description: string | undefined,
    thoughtLevels: ThoughtLevel[],
  ): void {
    const existing = this.models.get(id);
    const mergedLevels =
      existing && existing.allowedThoughtLevels.length > thoughtLevels.length
        ? existing.allowedThoughtLevels
        : thoughtLevels;
    this.models.set(id, {
      id,
      name,
      description: description ?? existing?.description,
      allowedThoughtLevels: mergedLevels,
      contextWindow: existing?.contextWindow,
      catalog: this.catalog?.lookup(id) ?? existing?.catalog,
    });
  }

  public hasModel(id: string): boolean {
    return this.models.size === 0 || this.resolveModelId(id) !== undefined;
  }

  public getModel(id: string): ModelDescriptor | undefined {
    const resolved = this.resolveModelId(id);
    return resolved ? this.models.get(resolved) : undefined;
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
