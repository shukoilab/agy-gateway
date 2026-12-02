import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  type DevGatewayHandle,
  LOW_MODEL,
  LOW_REASONING_EFFORT,
  startDevGateway,
} from "../helper.js";

describe("E2E G: Compaction & warm worker reuse", () => {
  let gw: DevGatewayHandle | undefined;

  beforeAll(async () => {
    gw = await startDevGateway({
      COMPACTION_THRESHOLD: "0.1",
      COMPACT_TIMEOUT_MS: "30000",
    });
  }, 30_000);

  afterAll(async () => {
    await gw?.stop();
  });

  it("completes Turn 1 and accepts Turn 2 on warm worker without getting stuck in COMPACTING", async () => {
    if (!gw) throw new Error("Gateway not started");
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      ...(gw.apiKey ? { Authorization: `Bearer ${gw.apiKey}` } : {}),
    };

    const m1 = [{ role: "user", content: "Remember this code: COMPACT-77. Reply OK." }];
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
    const w1 = r1.headers.get("x-agy-worker-id");
    const a1 = d1.choices?.[0]?.message?.content ?? "OK";

    // Brief pause to allow any background compaction microtask/turn to settle
    await new Promise((r) => setTimeout(r, 500));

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
    const w2 = r2.headers.get("x-agy-worker-id");
    const a2 = d2.choices?.[0]?.message?.content ?? "";

    const indicators = {
      turn1Status200: r1.status === 200,
      turn2Status200: r2.status === 200,
      turn2Route: r2.headers.get("x-agy-route"),
      sameWorker: w1 !== null && w1 === w2,
      recalledCode: a2.includes("COMPACT-77"),
      finishReasonStop: d2.choices?.[0]?.finish_reason === "stop",
    };
    console.info("[PASS_INDICATORS:G]", JSON.stringify(indicators));

    expect(indicators.turn1Status200).toBe(true);
    expect(indicators.turn2Status200).toBe(true);
    expect(indicators.turn2Route).toBe("warm_hit");
    expect(indicators.sameWorker).toBe(true);
    expect(indicators.recalledCode).toBe(true);
    expect(indicators.finishReasonStop).toBe(true);
  }, 60_000);
});
