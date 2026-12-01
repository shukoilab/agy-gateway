import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { type DevGatewayHandle, LOW_MODEL, startDevGateway } from "../helper.js";

describe("E2E Anthropic C: Simple messages with stream and system prompt", () => {
  let gw: DevGatewayHandle | undefined;

  beforeAll(async () => {
    gw = await startDevGateway();
  }, 30_000);

  afterAll(async () => {
    await gw?.stop();
  });

  it("streams Anthropic SSE sequence obeying system prompt without [DONE]", async () => {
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
        stream: true,
        thinking: { type: "enabled", budget_tokens: 1024 },
        system: "Always start your reply with CANARY-ANTH-C:",
        messages: [{ role: "user", content: "Say OK." }],
      }),
    });

    const rawSse = await res.text();
    const events: Array<{ event: string; data: Record<string, unknown> }> = [];
    for (const frame of rawSse.split("\n\n")) {
      const evLine = frame.split("\n").find((l) => l.startsWith("event: "));
      const dataLine = frame.split("\n").find((l) => l.startsWith("data: "));
      if (evLine && dataLine) {
        events.push({
          event: evLine.slice(7).trim(),
          data: JSON.parse(dataLine.slice(6)) as Record<string, unknown>,
        });
      }
    }

    const eventNames = events.map((e) => e.event);
    const fullText = events
      .filter((e) => e.event === "content_block_delta")
      .map((e) => {
        const delta = e.data.delta as { type?: string; text?: string } | undefined;
        return delta?.type === "text_delta" ? (delta.text ?? "") : "";
      })
      .join("");
    const hasThinkingDelta = events.some((e) => {
      if (e.event !== "content_block_delta") return false;
      const delta = e.data.delta as { type?: string } | undefined;
      return delta?.type === "thinking_delta";
    });
    const messageDelta = events.find((e) => e.event === "message_delta");
    const msgDeltaUsage = messageDelta?.data.usage as { output_tokens?: number } | undefined;
    const msgDeltaBody = messageDelta?.data.delta as { stop_reason?: string } | undefined;

    const indicators = {
      status200: res.status === 200,
      sseContentType: (res.headers.get("content-type") ?? "").includes("text/event-stream"),
      noOpenAiDone: !rawSse.includes("data: [DONE]"),
      startsWithMessageStart: eventNames[0] === "message_start",
      hasContentBlockStartDeltaStop:
        eventNames.includes("content_block_start") &&
        eventNames.includes("content_block_delta") &&
        eventNames.includes("content_block_stop"),
      hasMessageDeltaEndTurn:
        eventNames.includes("message_delta") && msgDeltaBody?.stop_reason === "end_turn",
      endsWithMessageStop: eventNames[eventNames.length - 1] === "message_stop",
      systemPromptObeyed: fullText.includes("CANARY-ANTH-C:"),
      thinkingDeltaObserved: hasThinkingDelta,
      usageInMessageDelta: (msgDeltaUsage?.output_tokens ?? 0) > 0,
    };
    console.info("[PASS_INDICATORS:ANTHROPIC_C]", JSON.stringify(indicators));

    expect(indicators.status200).toBe(true);
    expect(indicators.sseContentType).toBe(true);
    expect(indicators.noOpenAiDone).toBe(true);
    expect(indicators.startsWithMessageStart).toBe(true);
    expect(indicators.hasContentBlockStartDeltaStop).toBe(true);
    expect(indicators.hasMessageDeltaEndTurn).toBe(true);
    expect(indicators.endsWithMessageStop).toBe(true);
    expect(indicators.systemPromptObeyed).toBe(true);
    expect(indicators.usageInMessageDelta).toBe(true);
  }, 45_000);
});
