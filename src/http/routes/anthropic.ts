import { randomBytes } from "node:crypto";
import type { ServerResponse } from "node:http";
import type { AgyWorker, PromptOutcome } from "../../acp/worker.js";
import {
  buildColdPromptBlocks,
  buildFramedSystemPrompt,
  buildUserContentBlocks,
} from "../../canonical/flatten.js";
import { canonicalizeArguments, computePrefixHash } from "../../canonical/hash.js";
import { normalizeRequest, RequestValidationError } from "../../canonical/normalize.js";
import { anthropicMessageRequestSchema } from "../../types/anthropic.js";
import type { CanonicalMessage, RouteType } from "../../types/canonical.js";
import type { FinishReason, OpenAIToolCall } from "../../types/openai.js";
import { AnthropicSseWriter } from "../streaming/anthropic-sse-writer.js";
import { mapAcpUsageToOpenAI } from "../streaming/sse-writer.js";
import { StreamGuard } from "../streaming/stream-guard.js";
import {
  anthropicToOpenAIRequest,
  mapOpenAIFinishToAnthropicStopReason,
  mapOpenAIUsageToAnthropic,
} from "../transform/anthropic.js";
import type { CompletionDeps } from "./completions.js";

/**
 * @purpose Handler for Anthropic Messages API `POST /v1/messages` (streaming & non-streaming).
 * @rationale Translates Anthropic payloads into canonical OpenAI requests and reuses Pattern C workers, Reverse-MCP bridge, and StreamGuard.
 */

function extractTrailingToolMessages(
  messages: CanonicalMessage[],
): Array<Extract<CanonicalMessage, { role: "tool" }>> {
  const trailing: Array<Extract<CanonicalMessage, { role: "tool" }>> = [];
  for (let i = messages.length - 1; i >= 0; i--) {
    const msg = messages[i];
    if (msg.role === "tool") {
      trailing.unshift(msg);
    } else {
      break;
    }
  }
  return trailing;
}

export async function handleAnthropicMessages(
  rawBody: unknown,
  res: ServerResponse,
  signal: AbortSignal,
  deps: CompletionDeps,
): Promise<void> {
  const { config, logger, pool, bridge, mcpServer, modelRegistry } = deps;
  const parsed = anthropicMessageRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    throw new RequestValidationError(
      parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "),
      400,
      "invalid_request",
    );
  }

  const openAiReq = anthropicToOpenAIRequest(parsed.data, config);
  const icr = await normalizeRequest(openAiReq, config);

  if (!modelRegistry.hasModel(icr.model)) {
    throw new RequestValidationError(
      `The model '${icr.model}' does not exist`,
      404,
      "model_not_found",
      "model",
    );
  }

  const msgId = `msg_${randomBytes(12).toString("hex")}`;
  const reqLog = logger.child({ msgId, model: icr.model, api: "anthropic" });

  let route: RouteType = "cold_fallback";
  let worker: AgyWorker | null = null;
  let pendingToolResults: Array<{ toolCallId: string; content: string }> | null = null;

  const trailingTools = extractTrailingToolMessages(icr.messages);
  if (trailingTools.length > 0) {
    const toolIds = trailingTools.map((t) => t.toolCallId);
    const matchedWorkerId = bridge.findWorkerForToolCalls(toolIds);
    const candidate = matchedWorkerId ? pool.getWorker(matchedWorkerId) : undefined;

    const expectedMatch =
      candidate !== undefined &&
      candidate.state === "SUSPENDED_ON_TOOL" &&
      candidate.configHash === icr.configHash &&
      candidate.activePromptPromise !== null &&
      candidate.expectedToolCallIds.length === toolIds.length &&
      toolIds.every((id) => candidate.expectedToolCallIds.includes(id));

    if (expectedMatch && candidate) {
      route = "tool_resume";
      worker = candidate;
      worker.state = "GENERATING";
      worker.expectedToolCallIds = [];
      pendingToolResults = trailingTools.map((t) => ({
        toolCallId: t.toolCallId,
        content: t.content,
      }));
    } else {
      const orphanWorkerId = bridge.findAnyWorkerForToolCalls(toolIds);
      if (orphanWorkerId) {
        const orphan = pool.getWorker(orphanWorkerId);
        if (orphan) await pool.destroyWorker(orphan);
      }
    }
  }

  if (
    !worker &&
    trailingTools.length === 0 &&
    icr.messages[icr.messages.length - 1]?.role === "user"
  ) {
    const warm = pool.acquireWarmWorker(icr.parentHash);
    if (warm) {
      route = "warm_hit";
      worker = warm;
    }
  }

  if (!worker) {
    route = "cold_fallback";
    worker = await pool.claimStandbyOrSpawn();
    worker.configHash = icr.configHash;

    const useMcp = icr.tools.length > 0 && icr.toolChoice !== "none";
    if (useMcp) {
      bridge.registerWorker(worker.id, worker.secret, icr.tools, {
        parallelToolCalls: icr.parallelToolCalls,
        batchWindowMs: config.TOOL_BATCH_WINDOW_MS,
        suspendedTimeoutMs: config.SUSPENDED_TOOL_TIMEOUT_MS,
      });
    }

    try {
      await worker.createSession({
        mcpUrl: useMcp ? mcpServer.getWorkerUrl(worker.id, worker.secret) : null,
        systemPrompt: buildFramedSystemPrompt(icr),
        model: icr.model,
        thoughtLevel: icr.thoughtLevel,
      });
    } catch (err) {
      await pool.destroyWorker(worker);
      throw err;
    }
  }

  const activeWorker = worker;
  const extraHeaders: Record<string, string> = {};
  if (config.EXPOSE_DEBUG_HEADERS) {
    extraHeaders["X-Agy-Route"] = route;
    extraHeaders["X-Agy-Worker-Id"] = activeWorker.id;
  }

  const guard = new StreamGuard(icr.stopSequences, icr.maxOutputTokens);
  const sse = icr.stream ? new AnthropicSseWriter(res, msgId, icr.model) : null;
  if (sse) {
    sse.initHeaders(extraHeaders);
  }

  let accumulatedContent = "";
  let accumulatedThought = "";
  let dirty = false;
  let suspendedOnTool = false;
  let aborted = false;
  let hadStopSequence = false;
  let matchedStopSequence: string | null = null;

  const onAbort = () => {
    aborted = true;
    dirty = true;
    void activeWorker.cancel().finally(() => {
      void pool.destroyWorker(activeWorker);
    });
  };
  signal.addEventListener("abort", onAbort, { once: true });

  const turnCompletionPromise = new Promise<{
    finishReason: FinishReason;
    toolCalls?: OpenAIToolCall[];
    outcome?: PromptOutcome;
  }>((resolveTurn, rejectTurn) => {
    let settled = false;

    bridge.setTurnCallbacks(
      activeWorker.id,
      (calls) => {
        if (settled) return;
        settled = true;
        const flushed = guard.flush();
        if (flushed.emitText) {
          accumulatedContent += flushed.emitText;
          sse?.writeText(flushed.emitText);
        }
        if (flushed.triggered === "stop" || flushed.triggered === "length") {
          if (flushed.matchedStopSequence != null) {
            hadStopSequence = true;
            matchedStopSequence = flushed.matchedStopSequence;
          }
          dirty = true;
          void activeWorker.cancel();
          resolveTurn({ finishReason: flushed.triggered });
          return;
        }
        suspendedOnTool = true;
        activeWorker.state = "SUSPENDED_ON_TOOL";
        activeWorker.expectedToolCallIds = calls.map((c) => c.id);
        resolveTurn({ finishReason: "tool_calls", toolCalls: calls });
      },
      () => {
        if (!settled) {
          settled = true;
          dirty = true;
          rejectTurn(new Error("Suspended tool call timed out"));
        }
      },
    );

    activeWorker.setActiveSink({
      onThoughtChunk: (text) => {
        if (settled || aborted) return;
        accumulatedThought += text;
        sse?.writeThinking(text);
      },
      onMessageChunk: (text) => {
        if (settled || aborted) return;
        const result = guard.push(text);
        if (result.emitText) {
          accumulatedContent += result.emitText;
          sse?.writeText(result.emitText);
        }
        if (result.triggered) {
          settled = true;
          dirty = true;
          if (result.triggered === "stop") {
            hadStopSequence = true;
            matchedStopSequence = result.matchedStopSequence ?? null;
          }
          void activeWorker.cancel();
          resolveTurn({ finishReason: result.triggered });
        }
      },
    });

    let promptPromise: Promise<PromptOutcome> | null = null;
    if (route === "tool_resume" && pendingToolResults) {
      promptPromise = activeWorker.activePromptPromise;
      bridge.resolveToolCalls(pendingToolResults);
    } else if (route === "warm_hit") {
      const lastMsg = icr.messages[icr.messages.length - 1] as Extract<
        CanonicalMessage,
        { role: "user" }
      >;
      promptPromise = activeWorker.sendPrompt(buildUserContentBlocks(lastMsg));
    } else if (route === "cold_fallback") {
      promptPromise = activeWorker.sendPrompt(buildColdPromptBlocks(icr));
    }

    if (!promptPromise) {
      if (!settled) {
        settled = true;
        dirty = true;
        rejectTurn(new Error("No active session/prompt promise for worker"));
      }
      return;
    }

    promptPromise
      .then((outcome) => {
        if (settled) return;
        settled = true;
        const flushed = guard.flush();
        if (flushed.emitText) {
          accumulatedContent += flushed.emitText;
          sse?.writeText(flushed.emitText);
        }
        if (flushed.triggered === "stop") hadStopSequence = true;
        const finishReason: FinishReason =
          flushed.triggered ?? (outcome.stopReason === "max_tokens" ? "length" : "stop");
        resolveTurn({ finishReason, outcome });
      })
      .catch((err) => {
        if (!settled) {
          settled = true;
          dirty = true;
          rejectTurn(err);
        }
      });
  });

  try {
    const turnResult = await turnCompletionPromise;
    if (aborted) return;

    const openAiUsage = mapAcpUsageToOpenAI(turnResult.outcome?.usage);
    const usage = mapOpenAIUsageToAnthropic(openAiUsage);
    const stopReason = mapOpenAIFinishToAnthropicStopReason(
      turnResult.finishReason,
      hadStopSequence,
    );

    if (sse) {
      if (turnResult.toolCalls && turnResult.toolCalls.length > 0) {
        sse.writeToolCalls(turnResult.toolCalls);
      }
      sse.finish(stopReason, usage, matchedStopSequence);
    } else {
      const contentBlocks: Array<Record<string, unknown>> = [];
      if (accumulatedThought) {
        contentBlocks.push({ type: "thinking", thinking: accumulatedThought });
      }
      if (accumulatedContent) {
        contentBlocks.push({ type: "text", text: accumulatedContent });
      }
      if (turnResult.toolCalls) {
        for (const tc of turnResult.toolCalls) {
          let inputObj: unknown = {};
          try {
            inputObj = JSON.parse(tc.function.arguments);
          } catch {
            inputObj = {};
          }
          contentBlocks.push({
            type: "tool_use",
            id: tc.id,
            name: tc.function.name,
            input: inputObj,
          });
        }
      }

      res.writeHead(200, { "Content-Type": "application/json", ...extraHeaders });
      res.end(
        JSON.stringify({
          id: msgId,
          type: "message",
          role: "assistant",
          content: contentBlocks,
          model: icr.model,
          stop_reason: stopReason,
          stop_sequence: matchedStopSequence,
          usage,
        }),
      );
    }

    reqLog.info(
      { route, workerId: activeWorker.id, stopReason, usage },
      "Completed Anthropic message",
    );

    if (dirty) {
      await pool.destroyWorker(activeWorker);
    } else if (!suspendedOnTool) {
      const assistantMsg: CanonicalMessage = {
        role: "assistant",
        text: accumulatedContent,
        toolCalls: (turnResult.toolCalls ?? []).map((tc) => ({
          id: tc.id,
          name: tc.function.name,
          arguments: canonicalizeArguments(tc.function.arguments),
        })),
      };
      const committedHash = computePrefixHash(icr.configHash, [...icr.messages, assistantMsg]);

      if (
        activeWorker.contextSize > 0 &&
        activeWorker.contextUsed / activeWorker.contextSize >= config.COMPACTION_THRESHOLD
      ) {
        activeWorker.state = "COMPACTING";
        void activeWorker.compact().then((ok) => {
          if (ok) {
            pool.promoteToIdle(activeWorker, committedHash);
          } else {
            void pool.destroyWorker(activeWorker);
          }
        });
      } else {
        pool.promoteToIdle(activeWorker, committedHash);
      }
    }
  } catch (err) {
    await pool.destroyWorker(activeWorker);
    throw err;
  } finally {
    signal.removeEventListener("abort", onAbort);
    activeWorker.setActiveSink(null);
  }
}
