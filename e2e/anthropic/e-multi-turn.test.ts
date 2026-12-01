import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { type DevGatewayHandle, LOW_MODEL, startDevGateway } from "../helper.js";

describe("E2E Anthropic E: Multi-turn conversation memory", () => {
  let gw: DevGatewayHandle | undefined;

  beforeAll(async () => {
    gw = await startDevGateway();
  }, 30_000);

  afterAll(async () => {
    await gw?.stop();
  });

  it("recalls canary token from turn 1 in turn 2 via POST /v1/messages", async () => {
    if (!gw) throw new Error("Gateway not started");
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "anthropic-version": gw.anthropicVersion,
      ...(gw.apiKey ? { "x-api-key": gw.apiKey } : {}),
    };

    const m1 = [{ role: "user", content: "Remember this code: FALCON-99. Reply OK." }];
    const r1 = await fetch(`${gw.baseUrl}/v1/messages`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: LOW_MODEL,
        max_tokens: 32,
        thinking: { type: "enabled", budget_tokens: 1024 },
        messages: m1,
      }),
    });
    const d1 = (await r1.json()) as {
      content: Array<{ type: string; text?: string }>;
    };
    const a1 = d1.content?.find((b) => b.type === "text")?.text ?? "OK";

    const r2 = await fetch(`${gw.baseUrl}/v1/messages`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: LOW_MODEL,
        max_tokens: 64,
        thinking: { type: "enabled", budget_tokens: 1024 },
        messages: [
          ...m1,
          { role: "assistant", content: a1 },
          {
            role: "user",
            content: "What code did I ask you to remember? Reply with the code only.",
          },
        ],
      }),
    });
    const d2 = (await r2.json()) as {
      stop_reason: string;
      content: Array<{ type: string; text?: string }>;
    };
    const a2 = d2.content?.find((b) => b.type === "text")?.text ?? "";

    const indicators = {
      turn1Status200: r1.status === 200,
      turn2Status200: r2.status === 200,
      turn2Route: r2.headers.get("x-agy-route"),
      recalledCanary: a2.includes("FALCON-99"),
      stopReasonEndTurn: d2.stop_reason === "end_turn",
    };
    console.info("[PASS_INDICATORS:ANTHROPIC_E]", JSON.stringify(indicators));

    expect(indicators.turn1Status200).toBe(true);
    expect(indicators.turn2Status200).toBe(true);
    expect(indicators.recalledCanary).toBe(true);
    expect(indicators.stopReasonEndTurn).toBe(true);
  }, 60_000);
});
