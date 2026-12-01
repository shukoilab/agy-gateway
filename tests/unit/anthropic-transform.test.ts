import { describe, expect, it } from "vitest";
import { loadConfig } from "../../src/config.js";
import {
  anthropicToOpenAIRequest,
  mapOpenAIFinishToAnthropicStopReason,
  mapOpenAIUsageToAnthropic,
} from "../../src/http/transform/anthropic.js";

describe("Anthropic <-> OpenAI Transform", () => {
  const config = loadConfig({
    ...process.env,
    ANTHROPIC_MODEL_ALIASES: '{"claude-3-5-sonnet-latest":"gemini-4-hydrogen"}',
  });

  it("maps model aliases, system prompt, tools, tool_choice, and images", () => {
    const res = anthropicToOpenAIRequest(
      {
        model: "claude-3-5-sonnet-latest",
        max_tokens: 128,
        system: [{ type: "text", text: "Be concise." }],
        stream: false,
        tools: [
          {
            name: "get_weather",
            description: "Get weather",
            input_schema: { type: "object", properties: { city: { type: "string" } } },
          },
        ],
        tool_choice: { type: "any" },
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: "Look at this:" },
              {
                type: "image",
                source: { type: "base64", media_type: "image/png", data: "AAAA" },
              },
            ],
          },
          {
            role: "assistant",
            content: [
              { type: "tool_use", id: "toolu_1", name: "get_weather", input: { city: "Jakarta" } },
            ],
          },
          {
            role: "user",
            content: [{ type: "tool_result", tool_use_id: "toolu_1", content: '{"temp":30}' }],
          },
        ],
      },
      config,
    );

    expect(res.model).toBe("gemini-4-hydrogen");
    expect(res.messages[0]).toEqual({ role: "system", content: "Be concise." });
    expect(res.messages[1]?.role).toBe("user");
    expect(res.messages[2]?.role).toBe("assistant");
    expect(res.messages[3]).toEqual({
      role: "tool",
      tool_call_id: "toolu_1",
      content: '{"temp":30}',
    });
    expect(res.tool_choice).toBe("required");
    expect(res.tools?.[0]?.function.name).toBe("get_weather");
  });

  it("maps stop reasons and usage accurately", () => {
    expect(mapOpenAIFinishToAnthropicStopReason("stop", false)).toBe("end_turn");
    expect(mapOpenAIFinishToAnthropicStopReason("stop", true)).toBe("stop_sequence");
    expect(mapOpenAIFinishToAnthropicStopReason("length")).toBe("max_tokens");
    expect(mapOpenAIFinishToAnthropicStopReason("tool_calls")).toBe("tool_use");

    const usage = mapOpenAIUsageToAnthropic({
      prompt_tokens: 1500,
      completion_tokens: 45,
      total_tokens: 1545,
      prompt_tokens_details: { cached_tokens: 1000, audio_tokens: 0 },
      completion_tokens_details: { reasoning_tokens: 10, audio_tokens: 0 },
    });
    expect(usage).toEqual({
      input_tokens: 1500,
      output_tokens: 45,
      cache_creation_input_tokens: 0,
      cache_read_input_tokens: 1000,
    });
  });
});
