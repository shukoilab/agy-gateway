import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { type DevGatewayHandle, LOW_MODEL, startDevGateway } from "../helper.js";

describe("E2E Anthropic A: GET /v1/models & GET /v1/models/:id", () => {
  let gw: DevGatewayHandle | undefined;

  beforeAll(async () => {
    gw = await startDevGateway();
  }, 30_000);

  afterAll(async () => {
    await gw?.stop();
  });

  it("lists and retrieves models in Anthropic shape", async () => {
    if (!gw) throw new Error("Gateway not started");
    const headers: Record<string, string> = {
      "anthropic-version": gw.anthropicVersion,
      ...(gw.apiKey ? { "x-api-key": gw.apiKey } : {}),
    };

    const res = await fetch(`${gw.baseUrl}/v1/models`, { headers });
    const body = (await res.json()) as {
      data: Array<{ type: string; id: string; display_name: string; created_at: string }>;
      has_more: boolean;
      first_id: string | null;
      last_id: string | null;
    };

    const singleRes = await fetch(`${gw.baseUrl}/v1/models/${LOW_MODEL}`, { headers });
    const singleBody = (await singleRes.json()) as {
      type: string;
      id: string;
      display_name: string;
      created_at: string;
    };

    const indicators = {
      listStatus200: res.status === 200,
      hasMoreFalse: body.has_more === false,
      nonEmptyData: Array.isArray(body.data) && body.data.length > 0,
      firstLastIdValid:
        body.first_id === (body.data[0]?.id ?? null) &&
        body.last_id === (body.data[body.data.length - 1]?.id ?? null),
      validModelFields: body.data.every(
        (m) =>
          m.type === "model" && Boolean(m.id) && Boolean(m.display_name) && Boolean(m.created_at),
      ),
      hasTargetModel: body.data.some((m) => m.id === LOW_MODEL),
      singleStatus200: singleRes.status === 200,
      singleTypeIsModel: singleBody.type === "model" && singleBody.id === LOW_MODEL,
    };
    console.info("[PASS_INDICATORS:ANTHROPIC_A]", JSON.stringify(indicators));

    expect(indicators.listStatus200).toBe(true);
    expect(indicators.hasMoreFalse).toBe(true);
    expect(indicators.nonEmptyData).toBe(true);
    expect(indicators.firstLastIdValid).toBe(true);
    expect(indicators.validModelFields).toBe(true);
    expect(indicators.hasTargetModel).toBe(true);
    expect(indicators.singleStatus200).toBe(true);
    expect(indicators.singleTypeIsModel).toBe(true);
  }, 30_000);
});
