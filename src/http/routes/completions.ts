import { randomBytes } from "node:crypto";
import type { ServerResponse } from "node:http";
import type { Logger } from "pino";
import type { ModelRegistry } from "../../acp/models.js";
import type { WorkerPool } from "../../acp/pool.js";
import type { AgyWorker, PromptOutcome } from "../../acp/worker.js";
import {
  buildColdPromptBlocks,
  buildFramedSystemPrompt,
  buildUserContentBlocks,
} from "../../canonical/flatten.js";
import { canonicalizeArguments, computePrefixHash } from "../../canonical/hash.js";
import { normalizeRequest, RequestValidationError } from "../../canonical/normalize.js";
import type { GatewayConfig } from "../../config.js";
import type { ReverseMcpBridge } from "../../mcp/bridge.js";
import type { LoopbackMcpServer } from "../../mcp/server.js";
import type { CanonicalMessage, RouteType } from "../../types/canonical.js";
import {
  chatCompletionRequestSchema,
  type FinishReason,
  type OpenAIToolCall,
} from "../../types/openai.js";
import { mapAcpUsageToOpenAI, SseWriter } from "../streaming/sse-writer.js";
import { StreamGuard } from "../streaming/stream-guard.js";

/**
 * @purpose Orchestrator for `POST /v1/chat/completions` implementing Pattern C (Route 1 Tool-Result Resume, Route 2 Warm Hit, Route 3 Cold Fallback).
 * @rationale Provides 100% stateless OpenAI HTTP/SSE semantics over stateful `agy acp` workers with zero dirty reuse.
 * @invariants Aborts/cancels dirty workers on client disconnect, stop-sequence cutoff, max_tokens cutoff, or upstream error.
 */

export interface CompletionDeps {
  config: GatewayConfig;
  logger: Logger;
  pool: WorkerPool;
  bridge: ReverseMcpBridge;
  mcpServer: LoopbackMcpServer;
  modelRegistry: ModelRegistry;
}

function stripJsonCodeFence(text: string): string {
  const trimmed = text.trim();
  const match = /^```(?:json)?\s*\n([\s\S]*?)\n```$/i.exec(trimmed);
  return match ? match[1].trim() : text;
}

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

export async function handleChatCompletions(
  rawBody: unknown,
  res: ServerResponse,
  signal: AbortSignal,
  deps: CompletionDeps,
): Promise<void> {
  const { config, logger, pool, bridge, mcpServer, modelRegistry } = deps;
  const parsedReq = chatCompletionRequestSchema.safeParse(rawBody);
  if (!parsedReq.success) {
    throw new RequestValidationError(
      parsedReq.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "),
      400,
      "invalid_request",
    );
  }

  const icr = await normalizeRequest(parsedReq.data, config);
  if (!modelRegistry.hasModel(icr.model)) {
    throw new RequestValidationError(
      `The model '${icr.model}' does not exist`,
      404,
      "model_not_found",
      "model",
    );
  }

  const requestId = `chatcmpl-${randomBytes(12).toString("hex")}`;
  const created = Math.floor(Date.now() / 1000);
  const reqLog = logger.child({ requestId, model: icr.model, thoughtLevel: icr.thoughtLevel });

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
        if (orphan) {
          await pool.destroyWorker(orphan);
        }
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
  if (icr.ignoredParams.length > 0) {
    extraHeaders["X-Agy-Ignored-Params"] = icr.ignoredParams.join(",");
  }

  const guard = new StreamGuard(icr.stopSequences, icr.maxOutputTokens);
  const sse = icr.stream ? new SseWriter(res, requestId, created, icr.model) : null;
  if (sse) {
    sse.initHeaders(extraHeaders);
  }

  let accumulatedContent = "";
  let accumulatedThought = "";
  let dirty = false;
  let suspendedOnTool = false;
  let aborted = false;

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
          sse?.writeContent(flushed.emitText);
        }
        if (flushed.triggered === "stop" || flushed.triggered === "length") {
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
        sse?.writeThought(text);
      },
      onMessageChunk: (text) => {
        if (settled || aborted) return;
        const result = guard.push(text);
        if (result.emitText) {
          accumulatedContent += result.emitText;
          sse?.writeContent(result.emitText);
        }
        if (result.triggered) {
          settled = true;
          dirty = true;
          const reason: FinishReason = result.triggered;
          void activeWorker.cancel();
          resolveTurn({ finishReason: reason });
        }
      },
    });

    let promptPromise: Promise<PromptOutcome> | null = null;
    if (route === "tool_resume" && pendingToolResults) {
      promptPromise = activeWorker.activePromptPromise;
      // Attach callbacks & sink BEFORE resolving deferred MCP tool calls to prevent race conditions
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
          sse?.writeContent(flushed.emitText);
        }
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

    const usage = mapAcpUsageToOpenAI(turnResult.outcome?.usage);

    if (sse) {
      if (turnResult.toolCalls && turnResult.toolCalls.length > 0) {
        sse.writeToolCalls(turnResult.toolCalls);
      }
      sse.finish(turnResult.finishReason, icr.includeUsage, usage);
    } else {
      const finalContent =
        icr.responseFormat && icr.responseFormat.type !== "text"
          ? stripJsonCodeFence(accumulatedContent)
          : accumulatedContent;

      res.writeHead(200, { "Content-Type": "application/json", ...extraHeaders });
      res.end(
        JSON.stringify({
          id: requestId,
          object: "chat.completion",
          created,
          model: icr.model,
          choices: [
            {
              index: 0,
              message: {
                role: "assistant",
                content: turnResult.toolCalls ? accumulatedContent || null : finalContent,
                ...(accumulatedThought ? { reasoning_content: accumulatedThought } : {}),
                ...(turnResult.toolCalls ? { tool_calls: turnResult.toolCalls } : {}),
              },
              logprobs: null,
              finish_reason: turnResult.finishReason,
            },
          ],
          usage,
        }),
      );
    }

    reqLog.info(
      {
        route,
        workerId: activeWorker.id,
        finishReason: turnResult.finishReason,
        usage,
      },
      "Completed chat completion",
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
