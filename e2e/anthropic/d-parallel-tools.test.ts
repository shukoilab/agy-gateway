import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { type DevGatewayHandle, LOW_MODEL, startDevGateway } from "../helper.js";

describe("E2E Anthropic D: Parallel 3 tools (get_name, get_weight, get_age)", () => {
  let gw: DevGatewayHandle | undefined;

  beforeAll(async () => {
    gw = await startDevGateway();
  }, 30_000);

  afterAll(async () => {
    await gw?.stop();
  });

  it("invokes all 3 Anthropic tools and synthesizes final answer", async () => {
    if (!gw) throw new Error("Gateway not started");
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "anthropic-version": gw.anthropicVersion,
      ...(gw.apiKey ? { "x-api-key": gw.apiKey } : {}),
    };

    const tools = [
      {
        name: "get_name",
        description: "Get the user's full name",
        input_schema: { type: "object", properties: { user_id: { type: "string" } } },
      },
      {
        name: "get_weight",
        description: "Get the user's weight in kg",
        input_schema: { type: "object", properties: { user_id: { type: "string" } } },
      },
      {
        name: "get_age",
        description: "Get the user's age in years",
        input_schema: { type: "object", properties: { user_id: { type: "string" } } },
      },
    ];

    const messages: Array<Record<string, unknown>> = [
      {
        role: "user",
        content: "Call get_name, get_weight, and get_age for user_id 'u1' in parallel right now.",
      },
    ];

    const toolOutputs: Record<string, string> = {
      get_name: '{"name":"Alice"}',
      get_weight: '{"weight_kg":55}',
      get_age: '{"age":28}',
    };

    const calledNames = new Set<string>();
    const toolUseIds: string[] = [];
    let sawToolUseStopReason = false;
    let finalStopReason = "";
    let finalText = "";
    let lastStatus = 0;

    for (let step = 0; step < 5; step++) {
      const res = await fetch(`${gw.baseUrl}/v1/messages`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          model: LOW_MODEL,
          max_tokens: 256,
          thinking: { type: "enabled", budget_tokens: 1024 },
          tools,
          messages,
        }),
      });
      lastStatus = res.status;
      const body = (await res.json()) as {
        stop_reason: string;
        content: Array<{
          type: string;
          id?: string;
          name?: string;
          input?: Record<string, unknown>;
          text?: string;
        }>;
      };

      finalStopReason = body.stop_reason ?? "";
      const toolUseBlocks = (body.content ?? []).filter((b) => b.type === "tool_use");
      if (finalStopReason !== "tool_use" || toolUseBlocks.length === 0) {
        finalText = (body.content ?? [])
          .filter((b) => b.type === "text")
          .map((b) => b.text ?? "")
          .join("");
        break;
      }

      sawToolUseStopReason = true;
      for (const blk of toolUseBlocks) {
        if (blk.name) calledNames.add(blk.name);
        if (blk.id) toolUseIds.push(blk.id);
      }

      messages.push({ role: "assistant", content: body.content });
      messages.push({
        role: "user",
        content: toolUseBlocks.map((blk) => ({
          type: "tool_result",
          tool_use_id: blk.id,
          content: toolOutputs[blk.name ?? ""] ?? "{}",
        })),
      });
    }

    const indicators = {
      lastStatus200: lastStatus === 200,
      sawToolUseStopReason,
      toolUseIdsCount: toolUseIds.length,
      all3ToolsCalled:
        calledNames.has("get_name") && calledNames.has("get_weight") && calledNames.has("get_age"),
      finalStopReasonEndTurn: finalStopReason === "end_turn",
      finalMentionsResults:
        finalText.includes("Alice") && finalText.includes("55") && finalText.includes("28"),
    };
    console.info("[PASS_INDICATORS:ANTHROPIC_D]", JSON.stringify(indicators));

    expect(indicators.lastStatus200).toBe(true);
    expect(indicators.sawToolUseStopReason).toBe(true);
    expect(indicators.all3ToolsCalled).toBe(true);
    expect(indicators.finalStopReasonEndTurn).toBe(true);
    expect(indicators.finalMentionsResults).toBe(true);
  }, 60_000);
});
