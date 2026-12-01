import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  type DevGatewayHandle,
  LOW_MODEL,
  LOW_REASONING_EFFORT,
  startDevGateway,
} from "../helper.js";

describe("E2E C: Simple chat with stream and system prompt", () => {
  let gw: DevGatewayHandle | undefined;

  beforeAll(async () => {
    gw = await startDevGateway();
  }, 30_000);

  afterAll(async () => {
    await gw?.stop();
  });

  it("streams SSE chunks obeying system prompt with [DONE] and usage", async () => {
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
        stream: true,
        stream_options: { include_usage: true },
        max_tokens: 64,
        messages: [
          { role: "system", content: "Always start your reply with CANARY-C:" },
          { role: "user", content: "Say OK." },
        ],
      }),
    });

    const rawSse = await res.text();
    const lines = rawSse
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l.startsWith("data: "));

    const hasDone = lines.includes("data: [DONE]");
    const jsonChunks = lines
      .filter((l) => l !== "data: [DONE]")
      .map(
        (l) =>
          JSON.parse(l.slice(6)) as {
            choices: Array<{
              delta: { role?: string; content?: string; reasoning_content?: string };
              finish_reason: string | null;
            }>;
            usage?: { total_tokens: number };
          },
      );

    const firstRole = jsonChunks[0]?.choices?.[0]?.delta?.role === "assistant";
    const fullContent = jsonChunks.map((c) => c.choices?.[0]?.delta?.content ?? "").join("");
    const hasReasoningDelta = jsonChunks.some(
      (c) => typeof c.choices?.[0]?.delta?.reasoning_content === "string",
    );
    const hasUsageChunk = jsonChunks.some((c) => (c.usage?.total_tokens ?? 0) > 0);

    const indicators = {
      status200: res.status === 200,
      sseContentType: (res.headers.get("content-type") ?? "").includes("text/event-stream"),
      roleDeltaFirst: firstRole,
      contentDeltaPresent: fullContent.length > 0,
      systemPromptObeyed: fullContent.includes("CANARY-C:"),
      reasoningDeltaObserved: hasReasoningDelta,
      usageChunkPresent: hasUsageChunk,
      doneTerminator: hasDone,
    };
    console.info("[PASS_INDICATORS:C]", JSON.stringify(indicators));

    expect(indicators.status200).toBe(true);
    expect(indicators.sseContentType).toBe(true);
    expect(indicators.roleDeltaFirst).toBe(true);
    expect(indicators.contentDeltaPresent).toBe(true);
    expect(indicators.systemPromptObeyed).toBe(true);
    expect(indicators.usageChunkPresent).toBe(true);
    expect(indicators.doneTerminator).toBe(true);
  }, 45_000);
});
