import type { ServerResponse } from "node:http";
import { resolve } from "node:path";
import type { Logger } from "pino";
import { describe, expect, it, vi } from "vitest";
import { type FetchLike, ModelsDevCatalog } from "../../src/acp/catalog.js";
import { ModelRegistry } from "../../src/acp/models.js";
import { WorkerPool } from "../../src/acp/pool.js";
import { loadConfig } from "../../src/config.js";
import { MetricsRegistry } from "../../src/http/metrics.js";
import {
  handleGetAnthropicModel,
  handleGetModel,
  handleListAnthropicModels,
  handleListModels,
} from "../../src/http/routes/models.js";
import { GatewayHttpServer } from "../../src/http/server.js";
import { ReverseMcpBridge } from "../../src/mcp/bridge.js";
import { LoopbackMcpServer } from "../../src/mcp/server.js";

function createSilentLogger(): Logger {
  const logger = {
    warn: vi.fn(),
    debug: vi.fn(),
    info: vi.fn(),
    error: vi.fn(),
    child: () => logger,
  } as unknown as Logger;
  return logger;
}

const SAMPLE_CATALOG_JSON = {
  google: {
    id: "google",
    models: {
      "gemini-4-hydrogen": {
        id: "gemini-4-hydrogen",
        name: "Gemini 4 Hydrogen",
        description:
          "Google's Gemini 4 model for everyday coding and agentic workflows, with four thinking levels and a 1M-token context window",
        family: "gemini",
        attachment: true,
        reasoning: true,
        reasoning_options: [{ type: "effort", values: ["low", "medium", "high", "xhigh"] }],
        tool_call: true,
        structured_output: true,
        temperature: false,
        knowledge: "2026-03",
        release_date: "2026-11-12",
        last_updated: "2026-11-12",
        modalities: { input: ["text", "image", "video", "audio", "pdf"], output: ["text"] },
        open_weights: false,
        limit: { context: 1_048_576, output: 65_536 },
        cost: { input: 1.5, output: 7.5, cache_read: 0.075, input_audio: 1.5 },
        canonical_model_id: "google/gemini-4-hydrogen",
      },
    },
  },
  anthropic: {
    id: "anthropic",
    models: {
      "claude-opus-4-6": {
        id: "claude-opus-4-6",
        name: "Claude Opus 4.6",
        reasoning: true,
        tool_call: true,
        attachment: true,
        structured_output: false,
        modalities: { input: ["text", "image"], output: ["text"] },
        limit: { context: 200_000, output: 32_000 },
        cost: { input: 15, output: 75, cache_read: 1.5 },
      },
    },
  },
};

function createMockRes() {
  let statusCode = 0;
  let body = "";
  const res = {
    writeHead(code: number) {
      statusCode = code;
      return res;
    },
    end(chunk?: string) {
      body = chunk ?? "";
    },
  } as unknown as ServerResponse;
  return {
    res,
    getStatus: () => statusCode,
    getJson: () => JSON.parse(body) as Record<string, unknown>,
  };
}

describe("ModelsDevCatalog & cold-start enrichment", () => {
  it("loads catalog, matches exact & suffix-stripped IDs, and enriches OpenAI & Anthropic responses", async () => {
    const fetchMock = vi.fn<FetchLike>().mockResolvedValue(
      new Response(JSON.stringify(SAMPLE_CATALOG_JSON), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const config = loadConfig({ ...process.env });
    const catalog = new ModelsDevCatalog(config, createSilentLogger(), fetchMock);
    const registry = new ModelRegistry();
    registry.setCatalog(catalog);

    await catalog.warmup();
    registry.updateFromConfigOptions([
      {
        id: "thought_level",
        options: [{ value: "low" }, { value: "medium" }, { value: "high" }, { value: "xhigh" }],
      },
      {
        id: "model",
        currentValue: "gemini-4-hydrogen",
        options: [
          { value: "gemini-4-hydrogen", name: "Gemini 4 Hydrogen" },
          { value: "claude-opus-4-6-thinking", name: "Claude Opus 4.6 (Thinking)" },
          { value: "unknown-local-model", name: "Unknown Local" },
        ],
      },
    ]);

    // OpenAI list: catalogue metadata is flattened to the top level (no `x_agy` wrapper);
    // `id`/`object`/`created`/`owned_by` overlay the record so it still satisfies the Model schema.
    const listRes = createMockRes();
    handleListModels(listRes.res, registry);
    expect(listRes.getStatus()).toBe(200);
    const listData = listRes.getJson().data as Array<Record<string, unknown>>;
    expect(listData).toHaveLength(3);
    expect(listData[0]).toMatchObject({
      id: "gemini-4-hydrogen",
      name: "Gemini 4 Hydrogen",
      object: "model",
      owned_by: "antigravity",
      family: "gemini",
      reasoning: true,
      description: SAMPLE_CATALOG_JSON.google.models["gemini-4-hydrogen"].description,
      limit: { context: 1_048_576, output: 65_536 },
    });
    expect(listData[0].x_agy).toBeUndefined();
    expect(listData[0].temperature).toBe(false);
    expect(listData[0].reasoning_options).toEqual([
      { type: "effort", values: ["low", "medium", "high", "xhigh"] },
    ]);
    expect(listData[1]).toMatchObject({
      object: "model",
      owned_by: "antigravity",
      name: "Claude Opus 4.6 (Thinking)",
      limit: { context: 200_000, output: 32_000 },
    });
    expect(listData[1].x_agy).toBeUndefined();
    expect(Object.keys(listData[2]).sort()).toEqual([
      "created",
      "id",
      "name",
      "object",
      "owned_by",
      "reasoning",
      "reasoning_options",
    ]);

    // Single OpenAI: matched -> flattened record, unknown -> 404
    const getMatched = createMockRes();
    handleGetModel(getMatched.res, registry, "gemini-4-hydrogen");
    expect(getMatched.getStatus()).toBe(200);
    expect(getMatched.getJson()).toMatchObject({
      id: "gemini-4-hydrogen",
      object: "model",
      owned_by: "antigravity",
      family: "gemini",
    });
    expect(getMatched.getJson().x_agy).toBeUndefined();

    const getMissing = createMockRes();
    handleGetModel(getMissing.res, registry, "does-not-exist");
    expect(getMissing.getStatus()).toBe(404);

    // Anthropic list & single: catalogue metadata flattened to the top level (no `x_agy` wrapper)
    const anthList = createMockRes();
    handleListAnthropicModels(anthList.res, registry);
    expect(anthList.getStatus()).toBe(200);
    const anthJson = anthList.getJson();
    expect(anthJson.has_more).toBe(false);
    expect(anthJson.first_id).toBe("gemini-4-hydrogen");
    expect(anthJson.last_id).toBe("unknown-local-model");
    const anthData = anthJson.data as Array<Record<string, unknown>>;
    expect(anthData[0]).toMatchObject({
      type: "model",
      id: "gemini-4-hydrogen",
      display_name: "Gemini 4 Hydrogen",
      family: "gemini",
      limit: { context: 1_048_576, output: 65_536 },
    });
    expect(anthData[0].x_agy).toBeUndefined();
    expect(typeof anthData[0].display_name).toBe("string");
    expect(typeof anthData[0].created_at).toBe("string");
    expect(anthData[2]).toMatchObject({
      type: "model",
      id: "unknown-local-model",
      display_name: "Unknown Local",
    });

    const anthSingle = createMockRes();
    handleGetAnthropicModel(anthSingle.res, registry, "gemini-4-hydrogen");
    expect(anthSingle.getStatus()).toBe(200);
    expect(anthSingle.getJson()).toMatchObject({
      type: "model",
      id: "gemini-4-hydrogen",
      family: "gemini",
    });
    expect(anthSingle.getJson().x_agy).toBeUndefined();
  });

  it("enforces single-flight concurrency and retains stale cache on HTTP error / malformed JSON", async () => {
    let calls = 0;
    const fetchMock = vi.fn<FetchLike>(async () => {
      calls++;
      if (calls === 1) {
        return new Response(JSON.stringify(SAMPLE_CATALOG_JSON), { status: 200 });
      }
      if (calls === 2) {
        return new Response("bad-json{", { status: 200 });
      }
      return new Response("upstream error", { status: 503 });
    });

    const config = loadConfig({ ...process.env, MODELS_DEV_CATALOG_TTL_MS: "1000" });
    const catalog = new ModelsDevCatalog(config, createSilentLogger(), fetchMock);

    // Concurrent refresh() calls share a single fetch
    await Promise.all([catalog.refresh(), catalog.refresh()]);
    expect(calls).toBe(1);
    expect(catalog.lookup("gemini-4-hydrogen")?.contextLimit).toBe(1_048_576);

    // Subsequent failed refreshes retain stale cache
    await catalog.refresh();
    await catalog.refresh();
    expect(calls).toBe(3);
    expect(catalog.lookup("gemini-4-hydrogen")?.contextLimit).toBe(1_048_576);
  });

  it("populates GET /v1/models immediately on cold start before any user turn", async () => {
    const fakeAgyPath = resolve(process.cwd(), "tests/integration/fake-agy.ts");
    const tsxBin = resolve(process.cwd(), "node_modules/.bin/tsx");
    const config = loadConfig({
      ...process.env,
      HOST: "127.0.0.1",
      PORT: "18799",
      AGY_BIN_PATH: tsxBin,
      AGY_BIN_ARGS: fakeAgyPath,
      STANDBY_POOL_SIZE: "1",
      MAX_TOTAL_WORKERS: "2",
      LOG_LEVEL: "silent",
    });
    const logger = createSilentLogger();
    const fetchMock = vi
      .fn<FetchLike>()
      .mockResolvedValue(new Response(JSON.stringify(SAMPLE_CATALOG_JSON), { status: 200 }));
    const catalog = new ModelsDevCatalog(config, logger, fetchMock);
    const registry = new ModelRegistry();
    registry.setCatalog(catalog);
    const bridge = new ReverseMcpBridge();
    const mcpServer = new LoopbackMcpServer(bridge, logger);
    const pool = new WorkerPool(config, logger, registry, bridge);
    const httpServer = new GatewayHttpServer({
      config,
      logger,
      pool,
      bridge,
      mcpServer,
      modelRegistry: registry,
      metrics: new MetricsRegistry(),
    });

    try {
      await mcpServer.start();
      await Promise.all([
        pool.start(),
        catalog.warmup().then(() => registry.enrichAllFromCatalog()),
      ]);
      const port = await httpServer.start();

      const resDefault = await fetch(`http://127.0.0.1:${port}/v1/models`);
      expect(resDefault.status).toBe(200);
      const bodyDefault = (await resDefault.json()) as { data: Array<Record<string, unknown>> };
      expect(bodyDefault.data.length).toBeGreaterThan(0);
      const hydrogen = bodyDefault.data.find((m) => m.id === "gemini-4-hydrogen");
      expect(hydrogen).toMatchObject({
        id: "gemini-4-hydrogen",
        object: "model",
        owned_by: "antigravity",
        family: "gemini",
      });
      expect(hydrogen?.x_agy).toBeUndefined();
    } finally {
      catalog.close();
      await httpServer.stop();
      await pool.shutdown();
      await mcpServer.stop();
    }
  });
});
