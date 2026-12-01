import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  type DevGatewayHandle,
  LOW_MODEL,
  LOW_REASONING_EFFORT,
  startDevGateway,
} from "../helper.js";

describe("E2E D: Parallel 3 tools (get_name, get_weight, get_age) in 1 turn", () => {
  let gw: DevGatewayHandle | undefined;

  beforeAll(async () => {
    gw = await startDevGateway();
  }, 30_000);

  afterAll(async () => {
    await gw?.stop();
  });

  it("invokes all 3 tools and synthesizes final answer", async () => {
    if (!gw) throw new Error("Gateway not started");
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      ...(gw.apiKey ? { Authorization: `Bearer ${gw.apiKey}` } : {}),
    };

    const tools = [
      {
        type: "function",
        function: {
          name: "get_name",
          description: "Get the user's full name",
          parameters: { type: "object", properties: { user_id: { type: "string" } } },
        },
      },
      {
        type: "function",
        function: {
          name: "get_weight",
          description: "Get the user's weight in kg",
          parameters: { type: "object", properties: { user_id: { type: "string" } } },
        },
      },
      {
        type: "function",
        function: {
          name: "get_age",
          description: "Get the user's age in years",
          parameters: { type: "object", properties: { user_id: { type: "string" } } },
        },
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
    let allValidJson = true;
    let finalFinishReason = "";
    let finalContent = "";
    let lastStatus = 0;

    for (let step = 0; step < 5; step++) {
      const res = await fetch(`${gw.baseUrl}/v1/chat/completions`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          model: LOW_MODEL,
          reasoning_effort: LOW_REASONING_EFFORT,
          parallel_tool_calls: true,
          tools,
          max_tokens: 256,
          messages,
        }),
      });
      lastStatus = res.status;
      const data = (await res.json()) as {
        choices: Array<{
          finish_reason: string;
          message: {
            content: string | null;
            tool_calls?: Array<{
              id: string;
              type: string;
              function: { name: string; arguments: string };
            }>;
          };
        }>;
      };
      const choice = data.choices?.[0];
      finalFinishReason = choice?.finish_reason ?? "";
      if (finalFinishReason !== "tool_calls" || !choice?.message?.tool_calls?.length) {
        finalContent = choice?.message?.content ?? "";
        break;
      }

      const toolCalls = choice.message.tool_calls;
      for (const tc of toolCalls) {
        calledNames.add(tc.function.name);
        try {
          JSON.parse(tc.function.arguments);
        } catch {
          allValidJson = false;
        }
      }

      messages.push({ role: "assistant", content: null, tool_calls: toolCalls });
      for (const tc of toolCalls) {
        messages.push({
          role: "tool",
          tool_call_id: tc.id,
          content: toolOutputs[tc.function.name] ?? "{}",
        });
      }
    }

    const indicators = {
      lastStatus200: lastStatus === 200,
      all3ToolsCalled:
        calledNames.has("get_name") && calledNames.has("get_weight") && calledNames.has("get_age"),
      allToolArgumentsValidJson: allValidJson,
      finalFinishReasonStop: finalFinishReason === "stop",
      finalMentionsResults:
        finalContent.includes("Alice") &&
        finalContent.includes("55") &&
        finalContent.includes("28"),
    };
    console.info("[PASS_INDICATORS:D]", JSON.stringify(indicators));

    expect(indicators.lastStatus200).toBe(true);
    expect(indicators.all3ToolsCalled).toBe(true);
    expect(indicators.allToolArgumentsValidJson).toBe(true);
    expect(indicators.finalFinishReasonStop).toBe(true);
    expect(indicators.finalMentionsResults).toBe(true);
  }, 60_000);
});
