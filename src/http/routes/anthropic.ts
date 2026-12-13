import { randomBytes } from "node:crypto";
import type { ServerResponse } from "node:http";
import { type AgyWorker, type PromptOutcome, UpstreamRateLimitError } from "../../acp/worker.js";
import {
  buildColdPromptBlocks,
  buildFramedSystemPrompt,
  buildResumeDeltaBlocks,
  buildUserContentBlocks,
  withClientSystem,
} from "../../canonical/flatten.js";
import { canonicalizeArguments, fingerprintMessage } from "../../canonical/hash.js";
import { normalizeRequest, RequestValidationError } from "../../canonical/normalize.js";
import { SessionIndex, type StoredSession } from "../../canonical/session-index.js";
import { extractToolTurn } from "../../canonical/tool-turn.js";
import { anthropicMessageRequestSchema } from "../../types/anthropic.js";
import type { CanonicalMessage, RouteType } from "../../types/canonical.js";
import type { FinishReason, OpenAIToolCall } from "../../types/openai.js";
import { ensureTokenizer } from "../../usage/token-count.js";
import { buildVisibleUsage } from "../../usage/visible-usage.js";
import { classifyResumeFailure } from "../metrics.js";
import { AnthropicSseWriter } from "../streaming/anthropic-sse-writer.js";
import { clampUsageToContext } from "../streaming/sse-writer.js";
import { StreamGuard } from "../streaming/stream-guard.js";
import {
  anthropicToOpenAIRequest,
  mapOpenAIFinishToAnthropicStopReason,
  mapOpenAIUsageToAnthropic,
} from "../transform/anthropic.js";
import { assertUpstreamProducedOutput, isUpstreamFailureBanner } from "../turn-outcome.js";
import { type CompletionDeps, maybeCompactWorker } from "./completions.js";

/**
 * @purpose Handler for Anthropic Messages API `POST /v1/messages` (streaming & non-streaming).
 * @rationale Translates Anthropic payloads into canonical OpenAI requests and reuses Pattern C workers, Reverse-MCP bridge, and StreamGuard.
 */

export async function handleAnthropicMessages(
  rawBody: unknown,
  res: ServerResponse,
  signal: AbortSignal,
  deps: CompletionDeps,
): Promise<void> {
  const { config, logger, pool, bridge, mcpServer, modelRegistry, metrics } = deps;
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
  // Usage is counted locally, so the tokenizer must be ready before the response is finalized.
  await ensureTokenizer();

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

  const toolTurn = extractToolTurn(icr.messages);
  const trailingTools = toolTurn?.toolMessages ?? [];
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
      if (toolTurn?.metadataSuffix && pendingToolResults.length > 0) {
        const last = pendingToolResults[pendingToolResults.length - 1];
        last.content = `${last.content}\n\n${toolTurn.metadataSuffix}`;
      }
    } else {
      const orphanWorkerId = bridge.findAnyWorkerForToolCalls(toolIds);
      if (orphanWorkerId) {
        const orphan = pool.getWorker(orphanWorkerId);
        if (orphan) await pool.destroyWorker(orphan);
      }
    }
  }

  // Route 2/2b: prefix-proven session reuse. One index serves both a live worker continuing in place
  // (`warm_hit`, no handshake) and a torn-down session replay (`session_resume`), so a follow-up turn
  // can never miss just because the client re-rendered what it echoed back.
  let resumeDeltaStart = 0;
  const reuseEligible =
    !worker &&
    trailingTools.length === 0 &&
    icr.messages[icr.messages.length - 1]?.role === "user" &&
    config.SESSION_REUSE_ENABLED;
  // Always computed: post-turn indexing must work for tool turns too, even though claiming is
  // restricted to plain user turns above.
  const bucketKey = SessionIndex.bucketKey(icr.configHash, icr.fingerprints);
  const reuseUseMcp = icr.tools.length > 0 && icr.toolChoice !== "none";
  // Live head first (cheapest), then a torn-down session that still proves a strict prefix.
  const liveClaim =
    reuseEligible &&
    bucketKey !== null &&
    pool.hasReusableSession(bucketKey, icr.fingerprints, reuseUseMcp, false, icr.systemLines)
      ? pool.claimReusableSession(bucketKey, icr.fingerprints, reuseUseMcp, false, icr.systemLines)
      : null;

  if (liveClaim?.liveWorker && bucketKey) {
    route = "warm_hit";
    worker = liveClaim.liveWorker;
    worker.state = "GENERATING";
    worker.lastUsedAt = Date.now();
    worker.configHash = icr.configHash;
  }

  // Peek before claiming a worker: a cold request must not pay a spawn it will immediately destroy.
  let stored: StoredSession | null = null;
  let resumeWorker: AgyWorker | null = null;
  if (
    reuseEligible &&
    !worker &&
    bucketKey &&
    pool.hasReusableSession(bucketKey, icr.fingerprints, reuseUseMcp, true, icr.systemLines)
  ) {
    resumeWorker = await pool.claimStandbyOrSpawn();
    if (pool.canResume(resumeWorker)) {
      stored =
        pool.claimReusableSession(bucketKey, icr.fingerprints, reuseUseMcp, true, icr.systemLines)
          ?.stored ?? null;
    }
  }

  if (resumeWorker && bucketKey && stored) {
    route = "session_resume";
    resumeDeltaStart = stored.fingerprints.length;
    worker = resumeWorker;
    worker.configHash = icr.configHash;

    const useMcp = icr.tools.length > 0 && icr.toolChoice !== "none";
    if (useMcp) {
      bridge.registerWorker(worker.id, worker.secret, icr.tools, {
        parallelToolCalls: icr.parallelToolCalls,
        suspendedTimeoutMs: config.SUSPENDED_TOOL_TIMEOUT_MS,
      });
    }

    metrics.recordResumeAttempt();
    try {
      await worker.resumeSession({
        mcpUrl: useMcp ? mcpServer.getWorkerUrl(worker.id, worker.secret) : null,
        model: icr.model,
        thoughtLevel: icr.thoughtLevel,
        sessionId: stored.sessionId,
        timeoutMs: config.SESSION_RESUME_TIMEOUT_MS,
      });
      metrics.recordResumeSuccess();
    } catch (err) {
      metrics.recordResumeFailure(classifyResumeFailure(err));
      reqLog.debug({ err, sessionId: stored.sessionId }, "Session resume failed; cold fallback");
      await pool.destroyWorker(worker);
      worker = null;
      resumeDeltaStart = 0;
    }
  } else if (resumeWorker) {
    await pool.destroyWorker(resumeWorker);
  }

  if (!worker) {
    route = "cold_fallback";
    worker = await pool.claimStandbyOrSpawn();
    worker.configHash = icr.configHash;

    const useMcp = icr.tools.length > 0 && icr.toolChoice !== "none";
    if (useMcp) {
      bridge.registerWorker(worker.id, worker.secret, icr.tools, {
        parallelToolCalls: icr.parallelToolCalls,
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
        // The context grows on tool turns too, and a tool-heavy session can run hundreds of them.
        // Compaction used to be considered only after a plain text turn, so such a session never
        // compacted and then died in the CLIENT's own compaction with "produced no summary"
        // (verified: 515-step session, all steps reporting zero usage). Trigger the check here as
        // well; `compact()` bails when a prompt is still active, so this is safe while suspended.
        maybeCompactWorker(activeWorker, pool, config);
        // `session/prompt` has not returned yet, so there is no `outcome`; the route computes this
        // turn's usage from the visible prompt and streamed text instead of reusing `agy`'s
        // session-cumulative counters.
        resolveTurn({
          finishReason: "tool_calls",
          toolCalls: calls,
        });
      },
      () => {
        // `settled` is already true once the turn was answered with `finish_reason: "tool_calls"`;
        // the worker is then parked awaiting a result that never came. Destroy it here, or it
        // holds its slot until the reaper notices (verified live: two such workers saturated a
        // `MAX_TOTAL_WORKERS=2` pool and every later request got 503 until a restart).
        dirty = true;
        if (!settled) {
          settled = true;
          rejectTurn(new Error("Suspended tool call timed out"));
        }
        void pool.destroyWorker(activeWorker);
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
        // `agy` emits upstream failures as assistant content, so reject the banner before it is
        // streamed; otherwise a quota failure reaches the client as a normal answer.
        if (accumulatedContent.length === 0 && isUpstreamFailureBanner(text)) {
          settled = true;
          dirty = true;
          sse?.discard();
          void activeWorker.cancel();
          rejectTurn(new UpstreamRateLimitError(text.trim()));
          return;
        }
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
      promptPromise = activeWorker.sendPrompt(
        withClientSystem(icr, buildUserContentBlocks(lastMsg)),
      );
    } else if (route === "session_resume") {
      promptPromise = activeWorker.sendPrompt(
        withClientSystem(icr, buildResumeDeltaBlocks(icr, resumeDeltaStart)),
      );
    } else if (route === "cold_fallback") {
      promptPromise = activeWorker.sendPrompt(withClientSystem(icr, buildColdPromptBlocks(icr)));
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

    assertUpstreamProducedOutput({
      toolCallCount: turnResult.toolCalls?.length ?? 0,
      contentChars: accumulatedContent.length,
      thoughtChars: accumulatedThought.length,
      usage: turnResult.outcome?.usage,
      content: accumulatedContent,
    });

    // `agy` reports session-cumulative counters (up to 3.2M cached tokens on a 1M window), so the
    // usage is counted from the visible prompt and this turn's streamed text instead.
    const openAiUsage = clampUsageToContext(
      buildVisibleUsage(icr, accumulatedContent, accumulatedThought),
      activeWorker.contextSize,
      activeWorker.contextUsed,
    );
    const usage = mapOpenAIUsageToAnthropic(openAiUsage);
    metrics.recordRoute(route);
    metrics.recordUsage(
      openAiUsage.prompt_tokens - openAiUsage.prompt_tokens_details.cached_tokens,
      openAiUsage.prompt_tokens_details.cached_tokens,
      openAiUsage.completion_tokens,
    );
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
      if (
        activeWorker.contextSize > 0 &&
        activeWorker.contextUsed / activeWorker.contextSize >= config.COMPACTION_THRESHOLD
      ) {
        maybeCompactWorker(activeWorker, pool, config);
      } else {
        activeWorker.state = "IDLE";
        activeWorker.lastUsedAt = Date.now();
        // The live worker serves the next turn in place, so indexing it needs no resume capability;
        // only the resume path is gated on the agent advertising `sessionCapabilities.resume`.
        if (bucketKey && activeWorker.sessionId) {
          pool.registerReusableSession(
            bucketKey,
            activeWorker.sessionId,
            [...icr.fingerprints, fingerprintMessage(assistantMsg)],
            {
              model: icr.model,
              thoughtLevel: icr.thoughtLevel,
              useMcp: icr.tools.length > 0 && icr.toolChoice !== "none",
              workerId: activeWorker.id,
              systemLines: icr.systemLines,
            },
          );
        }
      }
    }
  } catch (err) {
    await pool.destroyWorker(activeWorker);
    if (sse?.headersCommitted) {
      sse.failWithError(
        err instanceof Error ? err.message : "Upstream ACP error",
        err instanceof UpstreamRateLimitError ? "rate_limit_error" : "api_error",
      );
      reqLog.warn({ err }, "Failed messages request after stream started");
      return;
    }
    throw err;
  } finally {
    signal.removeEventListener("abort", onAbort);
    activeWorker.setActiveSink(null);
  }
}
