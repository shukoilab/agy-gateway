import type { Logger } from "pino";
import type { GatewayConfig } from "../config.js";

/**
 * @purpose Fetch, index, and cache model metadata from `models.dev/api.json?type=all` with single-flight, bounded timeout, and stale-cache fallback.
 * @rationale Enriches live ACP model IDs at startup with verified context/output limits, modalities, and capabilities without hardcoding or blocking HTTP startup unboundedly.
 * @invariants Never retains raw 6.7MB payload; single-flight prevents thundering herd; stale cache is preserved on refresh failure.
 */

export interface CatalogModelMetadata {
  id: string;
  name?: string;
  description?: string;
  releaseDate?: string;
  contextLimit?: number;
  outputLimit?: number;
  reasoning?: boolean;
  toolCall?: boolean;
  attachment?: boolean;
  structuredOutput?: boolean;
  modalities?: {
    input?: string[];
    output?: string[];
  };
  cost?: {
    input?: number;
    output?: number;
    cacheRead?: number;
  };
}

const PREFERRED_PROVIDERS = ["google", "anthropic", "openai", "google-vertex"];
const SUFFIX_RE = /-(low|medium|high|xhigh|thinking)$/i;

function normalizeKey(id: string): string {
  return id.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function parseModelEntry(raw: Record<string, unknown>): CatalogModelMetadata | null {
  const id = typeof raw.id === "string" ? raw.id : "";
  if (!id) return null;

  const limit = raw.limit as Record<string, unknown> | undefined;
  const contextLimit =
    typeof limit?.context === "number" && Number.isFinite(limit.context) && limit.context > 0
      ? limit.context
      : undefined;
  const outputLimit =
    typeof limit?.output === "number" && Number.isFinite(limit.output) && limit.output > 0
      ? limit.output
      : undefined;

  const rawMod = raw.modalities as Record<string, unknown> | undefined;
  const inputMod = Array.isArray(rawMod?.input)
    ? rawMod.input.filter((x): x is string => typeof x === "string")
    : undefined;
  const outputMod = Array.isArray(rawMod?.output)
    ? rawMod.output.filter((x): x is string => typeof x === "string")
    : undefined;

  const rawCost = raw.cost as Record<string, unknown> | undefined;
  const cost =
    rawCost && typeof rawCost === "object"
      ? {
          ...(typeof rawCost.input === "number" ? { input: rawCost.input } : {}),
          ...(typeof rawCost.output === "number" ? { output: rawCost.output } : {}),
          ...(typeof rawCost.cache_read === "number" ? { cacheRead: rawCost.cache_read } : {}),
        }
      : undefined;

  return {
    id,
    ...(typeof raw.name === "string" ? { name: raw.name } : {}),
    ...(typeof raw.description === "string" ? { description: raw.description } : {}),
    ...(typeof raw.release_date === "string" ? { releaseDate: raw.release_date } : {}),
    ...(contextLimit !== undefined ? { contextLimit } : {}),
    ...(outputLimit !== undefined ? { outputLimit } : {}),
    ...(typeof raw.reasoning === "boolean" ? { reasoning: raw.reasoning } : {}),
    ...(typeof raw.tool_call === "boolean" ? { toolCall: raw.tool_call } : {}),
    ...(typeof raw.attachment === "boolean" ? { attachment: raw.attachment } : {}),
    ...(typeof raw.structured_output === "boolean"
      ? { structuredOutput: raw.structured_output }
      : {}),
    ...(inputMod || outputMod
      ? {
          modalities: {
            ...(inputMod ? { input: inputMod } : {}),
            ...(outputMod ? { output: outputMod } : {}),
          },
        }
      : {}),
    ...(cost && Object.keys(cost).length > 0 ? { cost } : {}),
  };
}

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export class ModelsDevCatalog {
  private readonly config: GatewayConfig;
  private readonly logger: Logger;
  private readonly fetchImpl: FetchLike;

  private byExactId = new Map<string, CatalogModelMetadata>();
  private byNormalizedId = new Map<string, CatalogModelMetadata>();
  private rawByExactId = new Map<string, Record<string, unknown>>();
  private rawByNormalizedId = new Map<string, Record<string, unknown>>();
  private lastLoadedAt = 0;
  private inFlight: Promise<void> | null = null;
  private activeAbort: AbortController | null = null;

  constructor(config: GatewayConfig, logger: Logger, fetchImpl: FetchLike = fetch) {
    this.config = config;
    this.logger = logger.child({ component: "models-dev-catalog" });
    this.fetchImpl = fetchImpl;
  }

  public isStale(): boolean {
    if (!this.config.MODELS_DEV_CATALOG_ENABLED) return false;
    return (
      this.lastLoadedAt === 0 ||
      Date.now() - this.lastLoadedAt >= this.config.MODELS_DEV_CATALOG_TTL_MS
    );
  }

  public async warmup(): Promise<void> {
    if (!this.config.MODELS_DEV_CATALOG_ENABLED) return;
    if (!this.isStale()) return;
    await this.refresh();
  }

  public async ensureFresh(): Promise<void> {
    if (!this.config.MODELS_DEV_CATALOG_ENABLED) return;
    if (!this.isStale()) return;
    if (this.byExactId.size > 0) {
      // Stale-while-revalidate: trigger background refresh without blocking caller
      void this.refresh();
      return;
    }
    await this.refresh();
  }

  public refresh(): Promise<void> {
    if (!this.config.MODELS_DEV_CATALOG_ENABLED) return Promise.resolve();
    if (this.inFlight) return this.inFlight;

    const promise = this.doRefresh().finally(() => {
      if (this.inFlight === promise) {
        this.inFlight = null;
      }
    });
    this.inFlight = promise;
    return promise;
  }

  private async doRefresh(): Promise<void> {
    const controller = new AbortController();
    this.activeAbort = controller;
    const timer = setTimeout(() => controller.abort(), this.config.MODELS_DEV_CATALOG_TIMEOUT_MS);
    timer.unref();

    try {
      const res = await this.fetchImpl(this.config.MODELS_DEV_CATALOG_URL, {
        signal: controller.signal,
        headers: { Accept: "application/json" },
      });
      if (!res.ok) {
        this.logger.warn({ status: res.status }, "models.dev catalog fetch returned non-OK status");
        return;
      }
      const raw: unknown = await res.json();
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
        this.logger.warn("models.dev catalog returned unexpected non-object JSON");
        return;
      }

      const nextExact = new Map<string, CatalogModelMetadata>();
      const nextNorm = new Map<string, CatalogModelMetadata>();
      const nextRawExact = new Map<string, Record<string, unknown>>();
      const nextRawNorm = new Map<string, Record<string, unknown>>();

      const providers = Object.entries(raw as Record<string, unknown>);
      // Index preferred providers first so canonical entries win
      providers.sort(([a], [b]) => {
        const ia = PREFERRED_PROVIDERS.indexOf(a);
        const ib = PREFERRED_PROVIDERS.indexOf(b);
        if (ia !== -1 && ib !== -1) return ia - ib;
        if (ia !== -1) return -1;
        if (ib !== -1) return 1;
        return a.localeCompare(b);
      });

      for (const [, providerVal] of providers) {
        if (!providerVal || typeof providerVal !== "object") continue;
        const modelsObj = (providerVal as Record<string, unknown>).models;
        if (!modelsObj || typeof modelsObj !== "object") continue;

        for (const [modelKey, modelVal] of Object.entries(modelsObj as Record<string, unknown>)) {
          if (!modelVal || typeof modelVal !== "object") continue;
          const rawModel = modelVal as Record<string, unknown>;
          const parsed = parseModelEntry(rawModel);
          if (!parsed) continue;

          if (!nextExact.has(modelKey)) nextExact.set(modelKey, parsed);
          if (!nextExact.has(parsed.id)) nextExact.set(parsed.id, parsed);
          if (!nextRawExact.has(modelKey)) nextRawExact.set(modelKey, rawModel);
          if (!nextRawExact.has(parsed.id)) nextRawExact.set(parsed.id, rawModel);
          if (typeof rawModel.canonical_model_id === "string") {
            if (!nextRawExact.has(rawModel.canonical_model_id)) {
              nextRawExact.set(rawModel.canonical_model_id, rawModel);
            }
          }

          const normKey = normalizeKey(parsed.id);
          if (normKey && !nextNorm.has(normKey)) {
            nextNorm.set(normKey, parsed);
            nextRawNorm.set(normKey, rawModel);
          }
        }
      }

      if (nextExact.size > 0) {
        this.byExactId = nextExact;
        this.byNormalizedId = nextNorm;
        this.rawByExactId = nextRawExact;
        this.rawByNormalizedId = nextRawNorm;
        this.lastLoadedAt = Date.now();
        this.logger.info({ count: nextExact.size }, "Loaded models.dev catalog");
      }
    } catch (err) {
      this.logger.warn({ err }, "Failed to fetch models.dev catalog; retaining stale cache if any");
    } finally {
      clearTimeout(timer);
      if (this.activeAbort === controller) {
        this.activeAbort = null;
      }
    }
  }

  /**
   * @purpose Deterministically match an AGY model ID to a models.dev catalog entry.
   * @param agyModelId Model ID advertised by `agy acp`.
   * @returns Matched CatalogModelMetadata or undefined if not found.
   */
  public lookup(agyModelId: string): CatalogModelMetadata | undefined {
    if (this.byExactId.size === 0) return undefined;

    const exact = this.byExactId.get(agyModelId);
    if (exact) return exact;

    const stripped = agyModelId.replace(SUFFIX_RE, "");
    if (stripped !== agyModelId) {
      const strippedMatch = this.byExactId.get(stripped);
      if (strippedMatch) return strippedMatch;
    }

    const norm = normalizeKey(stripped);
    return norm ? this.byNormalizedId.get(norm) : undefined;
  }

  public getRawModelEntry(agyModelId: string): Record<string, unknown> | undefined {
    if (this.rawByExactId.size === 0) return undefined;
    const exact = this.rawByExactId.get(agyModelId);
    if (exact) return exact;
    const stripped = agyModelId.replace(SUFFIX_RE, "");
    if (stripped !== agyModelId) {
      const strippedMatch = this.rawByExactId.get(stripped);
      if (strippedMatch) return strippedMatch;
    }
    const norm = normalizeKey(stripped);
    return norm ? this.rawByNormalizedId.get(norm) : undefined;
  }

  public close(): void {
    this.activeAbort?.abort();
    this.activeAbort = null;
  }
}
