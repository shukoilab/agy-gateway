import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  type DevGatewayHandle,
  LOW_MODEL,
  LOW_REASONING_EFFORT,
  startDevGateway,
} from "../helper.js";

describe("E2E B: Simple chat without stream and without system prompt", () => {
  let gw: DevGatewayHandle | undefined;

  beforeAll(async () => {
    gw = await startDevGateway();
  }, 30_000);

  afterAll(async () => {
    await gw?.stop();
  });

  it("returns valid non-streaming OpenAI chat.completion", async () => {
    if (!gw) throw new Error("Gateway not started");
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      ...(gw.apiKey ? { Authorization: `Bearer ${gw.apiKey}` } : {}),
    };

    const res = await fetch(`${gw.baseUrl}/v1/chat/completions`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: LOW_MODEL,
        reasoning_effort: LOW_REASONING_EFFORT,
        stream: false,
        max_tokens: 64,
        messages: [{ role: "user", content: "Reply with exactly: ACK-B" }],
      }),
    });

    const body = (await res.json()) as {
      object: string;
      choices: Array<{
        finish_reason: string;
        message: { role: string; content: string };
      }>;
      usage: { prompt_tokens: number; completion_tokens: number; total_tokens: number };
    };

    const indicators = {
      status200: res.status === 200,
      objectIsChatCompletion: body.object === "chat.completion",
      roleIsAssistant: body.choices?.[0]?.message?.role === "assistant",
      contentNonEmpty: (body.choices?.[0]?.message?.content?.trim().length ?? 0) > 0,
      finishReasonStop: body.choices?.[0]?.finish_reason === "stop",
      usagePositive: (body.usage?.total_tokens ?? 0) > 0,
    };
    console.info("[PASS_INDICATORS:B]", JSON.stringify(indicators));

    expect(indicators.status200).toBe(true);
    expect(indicators.objectIsChatCompletion).toBe(true);
    expect(indicators.roleIsAssistant).toBe(true);
    expect(indicators.contentNonEmpty).toBe(true);
    expect(indicators.finishReasonStop).toBe(true);
    expect(indicators.usagePositive).toBe(true);
  }, 45_000);
});
