import { describe, expect, it } from "vitest";
import { isSummarizeWithoutToolsRequest, normalizeRequest } from "../../src/canonical/normalize.js";
import { loadConfig } from "../../src/config.js";
import type { ChatCompletionRequest } from "../../src/types/openai.js";

const config = loadConfig({ ...process.env });

/**
 * @purpose Lock the narrow compaction detection used to withdraw tools.
 * @rationale Live failure (2026-12-07, OpenCode `oc-agy`, session ses_db4363210ffemvwjgI23ZbxTvD):
 *   `/compact` sends a prompt that says "Do not continue the task or call tools" while attaching
 *   21 tools, and on a 1,039-message tool-heavy history the model answered with a `shell` call —
 *   `finish_reason: "tool_calls"`, 0 output tokens — so the client reported
 *   "Compaction produced no summary". Replaying the same payload with the tools withdrawn returns
 *   a real summary (`finish: "stop"`, 1,218 chars), which is what this predicate enables.
 */
const req = (content: string, extra: Partial<ChatCompletionRequest> = {}): ChatCompletionRequest =>
  ({
    model: "gemini-4-hydrogen",
    messages: [{ role: "user", content }],
    ...extra,
  }) as ChatCompletionRequest;

const OPENCODE_COMPACT =
  "You MUST summarize the conversation above into a structured summary that will be given to " +
  "another agent to resume the work. Do not continue the task or call tools. Return only the " +
  "structured summary in the requested format. Do not include a preamble, explanation, or other " +
  "commentary.";

describe("isSummarizeWithoutToolsRequest", () => {
  it("matches OpenCode's compaction prompt", () => {
    expect(isSummarizeWithoutToolsRequest(req(OPENCODE_COMPACT))).toBe(true);
  });

  it("matches only when the instruction forbids tools too", () => {
    expect(isSummarizeWithoutToolsRequest(req("Summarize this function for me."))).toBe(false);
  });

  it("does not match a coding turn that merely mentions tools", () => {
    expect(
      isSummarizeWithoutToolsRequest(
        req("Read src/index.ts, summarize what it exports, then call the build tool."),
      ),
    ).toBe(false);
  });

  it("never overrides an explicit tool_choice", () => {
    expect(isSummarizeWithoutToolsRequest(req(OPENCODE_COMPACT, { tool_choice: "auto" }))).toBe(
      false,
    );
    expect(isSummarizeWithoutToolsRequest(req(OPENCODE_COMPACT, { tool_choice: "none" }))).toBe(
      false,
    );
  });

  it("only inspects the final user instruction", () => {
    expect(
      isSummarizeWithoutToolsRequest({
        model: "gemini-4-hydrogen",
        messages: [
          { role: "user", content: OPENCODE_COMPACT },
          { role: "assistant", content: "ok" },
          { role: "user", content: "Now run the tests." },
        ],
      } as ChatCompletionRequest),
    ).toBe(false);
  });
});

describe("summarisation turn normalisation", () => {
  const tools = [
    { type: "function" as const, function: { name: "shell", parameters: { type: "object" } } },
  ];

  it("withdraws tools and moves the instruction into the system prompt", async () => {
    // Verified live on a 1,033-message replay: when the compaction instruction stays the last user
    // turn the model answers "I cannot continue without tools"; moved into the system prompt with
    // a one-line nudge it returns the required template (4/4 runs, 0 tool calls).
    const icr = await normalizeRequest(
      {
        model: "gemini-4-hydrogen",
        messages: [
          { role: "user", content: "do the work" },
          { role: "assistant", content: "done" },
          { role: "user", content: OPENCODE_COMPACT },
        ],
        tools,
      } as ChatCompletionRequest,
      config,
    );
    expect(icr.tools).toEqual([]);
    expect(icr.toolChoice).toBe("none");
    expect(icr.system).toContain("Do not continue the task or call tools");
    const last = icr.messages.at(-1);
    expect(last?.role).toBe("user");
    expect(last?.parts).toHaveLength(1);
    expect((last?.parts[0] as { text?: string } | undefined)?.text).toBe(
      "Follow the system instruction and reply now.",
    );
    // The instruction must not appear twice.
    expect(JSON.stringify(icr.messages)).not.toContain("Do not continue the task");
  });

  it("leaves an ordinary request untouched", async () => {
    const icr = await normalizeRequest(
      {
        model: "gemini-4-hydrogen",
        messages: [{ role: "user", content: "Read src/index.ts and summarise its exports." }],
        tools,
      } as ChatCompletionRequest,
      config,
    );
    expect(icr.tools).toHaveLength(1);
    expect(icr.toolChoice).toBeNull();
    expect(icr.system).toBe("");
  });
});
