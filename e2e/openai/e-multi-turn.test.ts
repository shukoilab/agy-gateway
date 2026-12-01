import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  type DevGatewayHandle,
  LOW_MODEL,
  LOW_REASONING_EFFORT,
  startDevGateway,
} from "../helper.js";

describe("E2E E: Multi-turn conversation memory", () => {
  let gw: DevGatewayHandle | undefined;

  beforeAll(async () => {
    gw = await startDevGateway();
  }, 30_000);

  afterAll(async () => {
    await gw?.stop();
  });

  it("recalls fact from turn 1 in turn 2", async () => {
    if (!gw) throw new Error("Gateway not started");
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      ...(gw.apiKey ? { Authorization: `Bearer ${gw.apiKey}` } : {}),
    };

    const m1 = [{ role: "user", content: "Remember this code: ZEBRA-42. Reply OK." }];
    const r1 = await fetch(`${gw.baseUrl}/v1/chat/completions`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: LOW_MODEL,
        reasoning_effort: LOW_REASONING_EFFORT,
        max_tokens: 32,
        messages: m1,
      }),
    });
    const d1 = (await r1.json()) as {
      choices: Array<{ message: { content: string } }>;
    };
    const a1 = d1.choices?.[0]?.message?.content ?? "OK";

    const r2 = await fetch(`${gw.baseUrl}/v1/chat/completions`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: LOW_MODEL,
        reasoning_effort: LOW_REASONING_EFFORT,
        max_tokens: 64,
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
      choices: Array<{ finish_reason: string; message: { content: string } }>;
    };
    const a2 = d2.choices?.[0]?.message?.content ?? "";

    const indicators = {
      turn1Status200: r1.status === 200,
      turn2Status200: r2.status === 200,
      turn2Route: r2.headers.get("x-agy-route"),
      recalledCode: a2.includes("ZEBRA-42"),
      finishReasonStop: d2.choices?.[0]?.finish_reason === "stop",
    };
    console.info("[PASS_INDICATORS:E]", JSON.stringify(indicators));

    expect(indicators.turn1Status200).toBe(true);
    expect(indicators.turn2Status200).toBe(true);
    expect(indicators.recalledCode).toBe(true);
    expect(indicators.finishReasonStop).toBe(true);
  }, 60_000);
});
