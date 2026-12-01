import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { type DevGatewayHandle, LOW_MODEL, startDevGateway } from "../helper.js";

describe("E2E A: GET /v1/models", () => {
  let gw: DevGatewayHandle | undefined;

  beforeAll(async () => {
    gw = await startDevGateway();
  }, 30_000);

  afterAll(async () => {
    await gw?.stop();
  });

  it("lists advertised models with valid OpenAI schema", async () => {
    if (!gw) throw new Error("Gateway not started");
    const headers: Record<string, string> = gw.apiKey
      ? { Authorization: `Bearer ${gw.apiKey}` }
      : {};

    const res = await fetch(`${gw.baseUrl}/v1/models`, { headers });
    const body = (await res.json()) as {
      object: string;
      data: Array<{ id: string; object: string; owned_by: string }>;
    };

    const indicators = {
      status200: res.status === 200,
      objectIsList: body.object === "list",
      nonEmptyData: Array.isArray(body.data) && body.data.length > 0,
      validModelFields: body.data.every((m) => Boolean(m.id) && Boolean(m.owned_by)),
      hasTargetModel: body.data.some((m) => m.id === LOW_MODEL),
    };
    console.info("[PASS_INDICATORS:A]", JSON.stringify(indicators));

    expect(indicators.status200).toBe(true);
    expect(indicators.objectIsList).toBe(true);
    expect(indicators.nonEmptyData).toBe(true);
    expect(indicators.validModelFields).toBe(true);
    expect(indicators.hasTargetModel).toBe(true);
  }, 30_000);
});
