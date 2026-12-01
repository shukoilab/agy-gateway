import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { type DevGatewayHandle, LOW_MODEL, startDevGateway } from "../helper.js";

describe("E2E Anthropic B: Simple messages without stream and without system prompt", () => {
  let gw: DevGatewayHandle | undefined;

  beforeAll(async () => {
    gw = await startDevGateway();
  }, 30_000);

  afterAll(async () => {
    await gw?.stop();
  });

  it("returns valid non-streaming Anthropic message", async () => {
    if (!gw) throw new Error("Gateway not started");
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "anthropic-version": gw.anthropicVersion,
      ...(gw.apiKey ? { "x-api-key": gw.apiKey } : {}),
    };

    const res = await fetch(`${gw.baseUrl}/v1/messages`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: LOW_MODEL,
        max_tokens: 64,
        thinking: { type: "enabled", budget_tokens: 1024 },
        messages: [{ role: "user", content: "Reply with exactly: ACK-ANTH-B" }],
      }),
    });

    const body = (await res.json()) as {
      id: string;
      type: string;
      role: string;
      content: Array<{ type: string; text?: string; thinking?: string }>;
      stop_reason: string;
      usage: { input_tokens: number; output_tokens: number };
    };

    const textBlock = body.content?.find((b) => b.type === "text");
    const indicators = {
      status200: res.status === 200,
      msgIdPrefix: body.id?.startsWith("msg_") ?? false,
      typeIsMessage: body.type === "message",
      roleIsAssistant: body.role === "assistant",
      textBlockNonEmpty: (textBlock?.text?.trim().length ?? 0) > 0,
      stopReasonEndTurn: body.stop_reason === "end_turn",
      usagePositive: (body.usage?.input_tokens ?? 0) > 0 && (body.usage?.output_tokens ?? 0) > 0,
    };
    console.info("[PASS_INDICATORS:ANTHROPIC_B]", JSON.stringify(indicators));

    expect(indicators.status200).toBe(true);
    expect(indicators.msgIdPrefix).toBe(true);
    expect(indicators.typeIsMessage).toBe(true);
    expect(indicators.roleIsAssistant).toBe(true);
    expect(indicators.textBlockNonEmpty).toBe(true);
    expect(indicators.stopReasonEndTurn).toBe(true);
    expect(indicators.usagePositive).toBe(true);
  }, 45_000);
});
