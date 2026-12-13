import { randomBytes } from "node:crypto";
import type { ServerResponse } from "node:http";
import type { Logger } from "pino";
import type { ModelRegistry } from "../../acp/models.js";
import type { WorkerPool } from "../../acp/pool.js";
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
import type { GatewayConfig } from "../../config.js";
import type { ReverseMcpBridge } from "../../mcp/bridge.js";
import type { LoopbackMcpServer } from "../../mcp/server.js";
import type { CanonicalMessage, RouteType } from "../../types/canonical.js";
import {
  chatCompletionRequestSchema,
  type FinishReason,
  type OpenAIToolCall,
} from "../../types/openai.js";
import { ensureTokenizer } from "../../usage/token-count.js";
import { buildVisibleUsage } from "../../usage/visible-usage.js";
import { classifyResumeFailure, type MetricsRegistry } from "../metrics.js";
import { clampUsageToContext, SseWriter } from "../streaming/sse-writer.js";
import { StreamGuard } from "../streaming/stream-guard.js";
import { assertUpstreamProducedOutput, isUpstreamFailureBanner } from "../turn-outcome.js";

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
  metrics: MetricsRegistry;
}

function stripJsonCodeFence(text: string): string {
  const trimmed = text.trim();
  const match = /^```(?:json)?\s*\n([\s\S]*?)\n```$/i.exec(trimmed);
  return match ? match[1].trim() : text;
}

/**
 * @purpose Classify why a trailing-tool turn cannot resume its suspended worker.
 * @param candidate Worker found by tool-call id, or undefined.
 * @param expected Expected tool-call ids recorded when the batch was flushed.
 * @param incoming Tool-call ids from the trailing `role: "tool"` messages.
 * @param configHash Config hash of the incoming request.
 * @returns A short reason string when resumption must be refused, else null.
 */
function toolResumeRejectReason(
  candidate: AgyWorker | undefined,
  expected: string[],
  incoming: string[],
  configHash: string,
  hasActivePrompt: boolean,
): string | null {
  if (!candidate) return "worker_gone";
  if (candidate.state !== "SUSPENDED_ON_TOOL") return `state_${candidate.state}`;
  if (candidate.configHash !== configHash) return "config_changed";
  if (!hasActivePrompt) return "no_active_prompt";
  if (expected.length !== incoming.length) return "id_count_mismatch";
  if (!incoming.every((id) => expected.includes(id))) return "id_set_mismatch";
  return null;
}

/**
 * @purpose Compact an over-threshold worker's session once its turn is over.
 * @rationale Compaction was previously considered only on the plain-text completion path, so a
 *   tool-heavy session — whose turns all end in `tool_calls` — could grow without ever compacting
 *   and then fail in the CLIENT's own compaction with "produced no summary" (verified: a 515-step
 *   OpenCode session). Calling this from the tool path closes that gap.
 * @param worker The worker that just finished a turn.
 * @returns Nothing; the compaction runs in the background and destroys the worker if it fails.
 * @invariants A worker whose prompt is still in flight is left alone (`compact()` refuses), and a
 *   worker below the threshold is untouched.
 */
export function maybeCompactWorker(
  worker: AgyWorker,
  pool: WorkerPool,
  config: GatewayConfig,
): void {
  if (worker.contextSize <= 0) return;
  if (worker.contextUsed / worker.contextSize < config.COMPACTION_THRESHOLD) return;
  // Compaction rewrites upstream context: the stored prefix no longer describes it.
  pool.forgetResumableSession(worker.sessionId);
  worker.state = "COMPACTING";
  void worker.compact().then((ok) => {
    if (ok) {
      worker.state = "IDLE";
      worker.lastUsedAt = Date.now();
    } else {
      void pool.destroyWorker(worker);
    }
  });
}

export async function handleChatCompletions(
  rawBody: unknown,
  res: ServerResponse,
  signal: AbortSignal,
  deps: CompletionDeps,
): Promise<void> {
  const { config, logger, pool, bridge, mcpServer, modelRegistry, metrics } = deps;
  const parsedReq = chatCompletionRequestSchema.safeParse(rawBody);
  if (!parsedReq.success) {
    throw new RequestValidationError(
      parsedReq.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "),
      400,
      "invalid_request",
    );
  }

  const icr = await normalizeRequest(parsedReq.data, config);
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

  const requestId = `chatcmpl-${randomBytes(12).toString("hex")}`;
  const created = Math.floor(Date.now() / 1000);
  const reqLog = logger.child({ requestId, model: icr.model, thoughtLevel: icr.thoughtLevel });

  let route: RouteType = "cold_fallback";
  let worker: AgyWorker | null = null;
  let pendingToolResults: Array<{ toolCallId: string; content: string }> | null = null;

  const toolTurn = extractToolTurn(icr.messages);
  const trailingTools = toolTurn?.toolMessages ?? [];
  reqLog.debug(
    {
      roles: icr.messages.map((m) => m.role),
      toolCalls: icr.messages
        .filter((m) => m.role === "assistant")
        .flatMap((m) => (m.role === "assistant" ? m.toolCalls.map((t) => t.name) : [])),
      toolResultIds: trailingTools.map((t) => t.toolCallId),
      hasMetadataSuffix: toolTurn?.metadataSuffix != null,
      tools: icr.tools.length,
      // `tool_choice` decides whether a summarisation request may answer with a tool call; without
      // it in the log a client-side "Compaction produced no summary" is undiagnosable.
      toolChoice: icr.toolChoice,
      stream: Boolean(parsedReq.data.stream),
    },
    "incoming request shape",
  );
  if (trailingTools.length > 0) {
    const toolIds = trailingTools.map((t) => t.toolCallId);
    const matchedWorkerId = bridge.findWorkerForToolCalls(toolIds);
    const candidate = matchedWorkerId ? pool.getWorker(matchedWorkerId) : undefined;

    const rejectReason = toolResumeRejectReason(
      candidate,
      candidate?.expectedToolCallIds ?? [],
      toolIds,
      icr.configHash,
      candidate?.activePromptPromise !== null && candidate !== undefined,
    );

    if (rejectReason === null && candidate) {
      route = "tool_resume";
      worker = candidate;
      worker.state = "GENERATING";
      worker.expectedToolCallIds = [];
      pendingToolResults = trailingTools.map((t) => ({
        toolCallId: t.toolCallId,
        content: t.content,
      }));
      // A metadata-only user tail (OpenCode `<system-update>`, Cline `<environment_details>`) is a
      // real turn the model should see, but resuming delivers tool results only. Append it to the
      // last result so no client content is silently dropped; the cold path would show it as well.
      if (toolTurn?.metadataSuffix && pendingToolResults.length > 0) {
        const last = pendingToolResults[pendingToolResults.length - 1];
        last.content = `${last.content}\n\n${toolTurn.metadataSuffix}`;
      }
    } else {
      if (rejectReason !== null) {
        reqLog.debug(
          {
            reason: rejectReason,
            toolIds,
            matchedWorkerId,
            workerState: candidate?.state,
            expectedToolCallIds: candidate?.expectedToolCallIds,
            hasActivePrompt: candidate?.activePromptPromise !== null,
          },
          "tool_resume rejected",
        );
      }
      const orphanWorkerId = bridge.findAnyWorkerForToolCalls(toolIds);
      if (orphanWorkerId) {
        const orphan = pool.getWorker(orphanWorkerId);
        if (orphan) {
          await pool.destroyWorker(orphan);
        }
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
      // Stale sid after a daemon restart, timeout, or capability race: fall through to cold replay.
      metrics.recordResumeFailure(classifyResumeFailure(err));
      reqLog.debug({ err, sessionId: stored.sessionId }, "Session resume failed; cold fallback");
      await pool.destroyWorker(worker);
      worker = null;
      resumeDeltaStart = 0;
    }
  } else if (resumeWorker) {
    // Claimed a standby but cannot resume: destroy it unused so the pool stays balanced.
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
        sse?.writeThought(text);
      },
      onMessageChunk: (text) => {
        if (settled || aborted) return;
        // `agy` reports a failed upstream request as assistant content (`end_turn\n⚠ ...\n`), so
        // the banner must be rejected before it reaches the client — otherwise a quota failure is
        // delivered as a normal answer and the caller re-sends the turn forever.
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

    assertUpstreamProducedOutput({
      toolCallCount: turnResult.toolCalls?.length ?? 0,
      contentChars: accumulatedContent.length,
      thoughtChars: accumulatedThought.length,
      usage: turnResult.outcome?.usage,
      content: accumulatedContent,
    });

    // `agy` reports session-cumulative counters (up to 3.2M cached tokens on a 1M window), so the
    // usage is counted from the visible prompt and this turn's streamed text instead.
    const usage = clampUsageToContext(
      buildVisibleUsage(icr, accumulatedContent, accumulatedThought),
      activeWorker.contextSize,
      activeWorker.contextUsed,
    );
    metrics.recordRoute(route);
    metrics.recordUsage(
      usage.prompt_tokens - usage.prompt_tokens_details.cached_tokens,
      usage.prompt_tokens_details.cached_tokens,
      usage.completion_tokens,
    );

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
    // A committed stream can no longer carry an HTTP status, so the failure must travel inside it;
    // otherwise the client sees a `200` that simply ends and treats the turn as a success.
    if (sse?.headersCommitted) {
      sse.failWithError(
        err instanceof Error ? err.message : "Upstream ACP error",
        err instanceof UpstreamRateLimitError ? "rate_limit_error" : "server_error",
        err instanceof UpstreamRateLimitError ? err.code : "upstream_error",
      );
      reqLog.warn({ err }, "Failed chat completion after stream started");
      return;
    }
    throw err;
  } finally {
    signal.removeEventListener("abort", onAbort);
    activeWorker.setActiveSink(null);
  }
}
