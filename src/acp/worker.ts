import { type ChildProcessWithoutNullStreams, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { Readable, Writable } from "node:stream";
import * as acp from "@agentclientprotocol/sdk/unstable";
import type { Logger } from "pino";
import { RequestValidationError } from "../canonical/normalize.js";
import { enforcePromptBudget, PROMPT_BUDGET_TOKENS } from "../canonical/prompt-budget.js";
import type { GatewayConfig } from "../config.js";
import type { AcpUsagePayload } from "../http/streaming/sse-writer.js";
import { MCP_BRIDGE_SERVER_NAME } from "../mcp/protocol.js";
import type { ThoughtLevel } from "../types/canonical.js";
import type { ModelRegistry } from "./models.js";
import { evaluatePermissionRequest } from "./permission.js";
import { applyProfileArgs, resolveProfileDir } from "./profile.js";

/**
 * @purpose AgyWorker wrapping an isolated `agy acp` subprocess via `@agentclientprotocol/sdk/unstable`.
 * @rationale Reconstructs the verified Zed -> `agy acp` v1 wire protocol (`clientInfo`, `clientCapabilities`, `session/new`, `session/set_config_option`, `session/set_mode`) while enforcing permission isolation and zombie-free teardown.
 * @invariants Never reuses a dirty worker after cancel/stop/max_tokens/error; always escalates SIGTERM -> SIGKILL on destroy.
 */

export type WorkerState =
  | "NONE"
  | "STANDBY"
  | "GENERATING"
  | "SUSPENDED_ON_TOOL"
  | "IDLE"
  | "COMPACTING"
  | "DESTROYING"
  | "TERMINATED";

export interface TurnEventSink {
  onThoughtChunk: (text: string) => void;
  onMessageChunk: (text: string) => void;
  onUsageUpdate?: (used: number, size: number) => void;
}

export interface PromptOutcome {
  stopReason: string;
  usage?: AcpUsagePayload;
}

/**
 * Process groups of every live `agy` child, so even a hard exit (uncaught crash, `process.exit` from
 * the fatal path) reaps descendants. `agy` spawns sandbox/MCP grandchildren; without this they
 * outlive the gateway as orphans.
 * @invariants Only a synchronous `SIGKILL` is used: `exit` handlers cannot await. Graceful shutdown
 *   still runs first and empties this set, so the hook is a no-op on the normal path.
 */
const liveProcessGroups = new Set<number>();
let exitHookInstalled = false;

/**
 * @purpose Per-child environment with the optional HTTP proxy applied to `agy` only.
 * @rationale `agy` honours `HTTP(S)_PROXY` via Go's `ProxyFromEnvironment` (verified on 1.5.21: Go
 *   binary, `net/http.ProxyFromEnvironment` linked, live `CONNECT` traffic observed). Setting the
 *   vars on the child instead of the gateway process keeps the gateway's own upstream calls
 *   (models.dev catalog, image fetch) untouched, and leaves the feature fully opt-in.
 * @param base Parent environment record.
 * @param proxy `AGY_HTTP_PROXY` value; empty disables the feature.
 * @param noProxy `AGY_NO_PROXY` bypass list (loopback must stay direct, or the loopback MCP bridge breaks).
 * @returns Environment record for the `agy` child.
 * @invariants Never mutates `base`.
 */
export function buildChildEnv(
  base: NodeJS.ProcessEnv,
  proxy: string,
  noProxy: string,
): NodeJS.ProcessEnv {
  if (proxy === "") return { ...base };
  const env: NodeJS.ProcessEnv = { ...base };
  env.HTTP_PROXY = proxy;
  env.HTTPS_PROXY = proxy;
  env.ALL_PROXY = proxy;
  env.http_proxy = proxy;
  env.https_proxy = proxy;
  env.all_proxy = proxy;
  if (noProxy !== "") {
    env.NO_PROXY = noProxy;
    env.no_proxy = noProxy;
  }
  return env;
}

function installExitHook(): void {
  if (exitHookInstalled) return;
  exitHookInstalled = true;
  process.on("exit", () => {
    for (const pid of liveProcessGroups) {
      try {
        process.kill(-pid, "SIGKILL");
      } catch {
        // Group already gone.
      }
    }
  });
}

export class PromptTimeoutError extends Error {
  public readonly statusCode = 504;
  public readonly code = "timeout";

  constructor(message = "Upstream agy prompt execution timed out") {
    super(message);
    this.name = "PromptTimeoutError";
  }
}

export class UpstreamRateLimitError extends Error {
  public readonly statusCode = 429;
  public readonly code = "rate_limit_exceeded";

  constructor(message: string) {
    super(message);
    this.name = "UpstreamRateLimitError";
  }
}

function mapAcpRequestError(err: unknown): Error {
  if (err instanceof Error) {
    const rpcErr = err as Error & { code?: number };
    const msg = err.message ?? "";
    if (rpcErr.code === -32602 && /unknown model/i.test(msg)) {
      return new RequestValidationError(msg, 404, "model_not_found", "model");
    }
    if (/rate.?limit|quota|429|resource.?exhausted/i.test(msg)) {
      return new UpstreamRateLimitError(msg);
    }
    return err;
  }
  return new Error(String(err));
}

/**
 * @purpose Read the live `currentValue` an agent reported for one config option.
 * @param configOptions Raw `configOptions` array from any session response.
 * @param optionId Config option id (`"model"` / `"thought_level"`).
 * @returns The reported value, or `null` when absent or not a string.
 */
function liveConfigValue(configOptions: unknown, optionId: string): string | null {
  if (!Array.isArray(configOptions)) return null;
  const option = (configOptions as Array<{ id?: string; currentValue?: unknown }>).find(
    (c) => c.id === optionId,
  );
  return typeof option?.currentValue === "string" ? option.currentValue : null;
}

export class AgyWorker {
  public readonly id: string;
  public readonly secret: string;
  public state: WorkerState = "NONE";
  public sessionId: string | null = null;
  public configHash: string | null = null;
  public expectedToolCallIds: string[] = [];
  public activePromptPromise: Promise<PromptOutcome> | null = null;
  /**
   * Usage of the in-flight `session/prompt`, filled the moment `agy` answers.
   * @rationale A tool-calling turn is resolved to the client as soon as the MCP batch flushes —
   *   before `session/prompt` returns — so the route cannot read `outcome.usage` for it. `agy`
   *   DOES report usage on that response (verified against 1.5.25: a tool turn returned
   *   `totalTokens: 13341`), and dropping it made OpenCode record `input: 0` for every step of
   *   tool-heavy sessions (515/515 steps of one live session), i.e. a broken context meter.
   */
  public lastTurnUsage: AcpUsagePayload | undefined;

  /**
   * The usage a tool-call turn should report when `session/prompt` has not answered yet.
   * @rationale `lastTurnUsage` is only filled once `session/prompt` resolves, which on a tool turn
   *   happens AFTER the turn was already answered to the client — so the very first tool step of
   *   every worker had nothing to report and OpenCode stored `input: 0`. The ACP `usage_update`
   *   notification arrives while the turn streams and carries the real context size, so it is the
   *   only figure available at that instant.
   * @returns The last completed turn's usage, else a usage built from the live context counter,
   *   else `undefined` when the agent has reported neither.
   * @invariants Never invents output tokens; only the prompt side is derived from `contextUsed`.
   */
  public usageForInFlightToolTurn(): AcpUsagePayload | undefined {
    if (this.lastTurnUsage) return this.lastTurnUsage;
    if (this.contextUsed <= 0) return undefined;
    return {
      inputTokens: this.contextUsed,
      cachedReadTokens: 0,
      outputTokens: 0,
      thoughtTokens: 0,
      totalTokens: this.contextUsed,
    };
  }
  public lastUsedAt = Date.now();
  public contextUsed = 0;
  public contextSize = 1_048_576;
  /** Advertised by the agent during `initialize`; gates the session-resume route. */
  public resumeSupported = false;

  private readonly config: GatewayConfig;
  private readonly logger: Logger;
  private readonly modelRegistry: ModelRegistry;
  private child: ChildProcessWithoutNullStreams | null = null;
  private ctx: acp.ClientContext | null = null;
  private activeSink: TurnEventSink | null = null;
  private currentModelId: string | null = null;
  private destroyPromise: Promise<void> | null = null;

  constructor(config: GatewayConfig, logger: Logger, modelRegistry: ModelRegistry) {
    this.id = randomBytes(6).toString("hex");
    this.secret = randomBytes(32).toString("hex");
    this.config = config;
    this.logger = logger.child({ workerId: this.id });
    this.modelRegistry = modelRegistry;
  }

  public setActiveSink(sink: TurnEventSink | null): void {
    this.activeSink = sink;
  }

  /**
   * @purpose Spawn `agy acp` in sandboxed cwd and complete ACP `initialize` handshake with Zed fingerprint.
   */
  public async initialize(): Promise<void> {
    if (this.state !== "NONE") {
      throw new Error(`Cannot initialize worker in state ${this.state}`);
    }

    const parsedArgs = this.config.AGY_BIN_ARGS.split(/\s+/).filter(Boolean);
    const args = applyProfileArgs(
      parsedArgs,
      resolveProfileDir(this.config.AGY_PROFILE_DIR),
      this.config.AGY_PROFILE_AGENT,
    );
    const child = spawn(this.config.AGY_BIN_PATH, args, {
      cwd: this.config.SANDBOX_CWD,
      stdio: ["pipe", "pipe", "pipe"],
      env: buildChildEnv(process.env, this.config.AGY_HTTP_PROXY, this.config.AGY_NO_PROXY),
      detached: process.platform !== "win32",
    });
    this.child = child;
    installExitHook();
    if (typeof child.pid === "number" && child.pid > 0 && process.platform !== "win32") {
      liveProcessGroups.add(child.pid);
    }

    child.stderr.on("data", (chunk: Buffer) => {
      const msg = chunk.toString("utf8").trim();
      if (msg) {
        this.logger.debug({ stderr: msg }, "agy stderr");
      }
    });

    child.on("exit", (code, signal) => {
      if (typeof child.pid === "number") liveProcessGroups.delete(child.pid);
      this.logger.debug({ code, signal }, "agy process exited");
      this.activeSink = null;
      if (this.state !== "DESTROYING" && this.state !== "TERMINATED") {
        this.state = "TERMINATED";
      }
    });

    const writable = Writable.toWeb(child.stdin) as WritableStream<Uint8Array>;
    const readable = Readable.toWeb(child.stdout) as ReadableStream<Uint8Array>;
    const stream = acp.ndJsonStream(writable, readable);

    const acpClient = acp
      .client({ name: this.config.ACP_CLIENT_NAME })
      .onRequest(acp.methods.client.session.requestPermission, async (reqCtx) => {
        return evaluatePermissionRequest(reqCtx.params);
      })
      .onNotification(acp.methods.client.session.update, (notifCtx) => {
        this.handleSessionUpdate(notifCtx.params as unknown as Record<string, unknown>);
      });

    await new Promise<void>((resolve, reject) => {
      void acpClient
        .connectWith(stream, async (clientCtx) => {
          this.ctx = clientCtx;
          const initRes = (await clientCtx.request(acp.methods.agent.initialize, {
            protocolVersion: 1,
            clientCapabilities: {
              fs: {
                readTextFile: true,
                writeTextFile: true,
              },
              terminal: true,
              session: {
                compaction: {},
                configOptions: {
                  boolean: {},
                },
                notices: {},
              },
              auth: {
                terminal: true,
              },
              elicitation: {
                form: {},
                url: {},
              },
              _meta: {
                terminal_output: true,
                "terminal-auth": true,
              },
            } as acp.InitializeRequest["clientCapabilities"],
            clientInfo: {
              name: this.config.ACP_CLIENT_NAME,
              title: this.config.ACP_CLIENT_TITLE,
              version: this.config.ACP_CLIENT_VERSION,
            },
          })) as unknown as { agentCapabilities?: { loadSession?: boolean } };
          const caps = (
            initRes as { agentCapabilities?: { sessionCapabilities?: { resume?: unknown } } }
          ).agentCapabilities;
          // Both the modern and legacy shape are honoured; absence of the capability keeps the
          // resume route disabled so behaviour is byte-identical to the cold-replay-only build.
          this.resumeSupported = Boolean(
            caps?.sessionCapabilities?.resume !== undefined ||
              (caps as { session_capabilities?: { resume?: unknown } })?.session_capabilities
                ?.resume !== undefined,
          );
          this.state = "STANDBY";
          resolve();
          await new Promise<void>((keepAliveResolve) => {
            child.once("exit", () => keepAliveResolve());
          });
        })
        .catch((err) => {
          if (this.state === "NONE") {
            reject(err);
          } else if (this.state === "DESTROYING" || this.state === "TERMINATED") {
            this.logger.debug(
              { state: this.state, reason: "expected_teardown" },
              "ACP connection closed",
            );
          } else {
            this.logger.warn(
              {
                err,
                state: this.state,
                inFlight: this.activePromptPromise !== null,
              },
              "Unexpected ACP connection closed",
            );
            this.state = "TERMINATED";
            this.activeSink = null;
          }
        });
    });
  }

  private handleSessionUpdate(params: Record<string, unknown>): void {
    const update = params.update as Record<string, unknown> | undefined;
    if (!update) return;

    const kind = update.sessionUpdate;
    if (kind === "usage_update") {
      const used = typeof update.used === "number" ? update.used : this.contextUsed;
      const size =
        typeof update.size === "number" && update.size > 0 ? update.size : this.contextSize;
      this.contextUsed = used;
      this.contextSize = size;
      if (this.currentModelId) {
        this.modelRegistry.updateContextWindow(this.currentModelId, size);
      }
      // Compaction is threshold-driven; without this line the trigger is invisible in production.
      this.logger.debug(
        { used, size, ratio: size > 0 ? Number((used / size).toFixed(3)) : null },
        "Context usage updated",
      );
      this.activeSink?.onUsageUpdate?.(used, size);
      return;
    }
    if (kind === "config_option_update") {
      this.modelRegistry.updateFromConfigOptions(update.configOptions);
      return;
    }
    if (kind === "agent_thought_chunk") {
      const content = update.content as { type?: string; text?: string } | undefined;
      if (content?.type === "text" && typeof content.text === "string") {
        this.activeSink?.onThoughtChunk(content.text);
      }
    } else if (kind === "agent_message_chunk") {
      const content = update.content as { type?: string; text?: string } | undefined;
      if (content?.type === "text" && typeof content.text === "string") {
        this.activeSink?.onMessageChunk(content.text);
      }
    }
  }

  /**
   * @purpose Probe available models and configOptions via lightweight `session/new` + `session/close` (0 LLM tokens).
   */
  public async probeConfigOptions(): Promise<void> {
    if (!this.ctx) throw new Error("Worker not initialized");
    const sessionRes = (await this.ctx.request(acp.methods.agent.session.new, {
      cwd: this.config.SANDBOX_CWD,
      additionalDirectories: [],
      mcpServers: [],
    })) as unknown as {
      sessionId: string;
      configOptions?: unknown;
      models?: unknown;
    };
    this.modelRegistry.updateFromSessionModels(sessionRes.models);
    this.modelRegistry.updateFromConfigOptions(sessionRes.configOptions);
    await this.ctx.request(acp.methods.agent.session.close, {
      sessionId: sessionRes.sessionId,
    });
  }

  /**
   * @purpose Create a new ACP session with optional loopback MCP server and configure model/thought_level/mode.
   */
  public async createSession(options: {
    mcpUrl: string | null;
    systemPrompt: string;
    model: string;
    thoughtLevel: ThoughtLevel;
  }): Promise<void> {
    if (!this.ctx) throw new Error("Worker not initialized");

    const mcpServers = options.mcpUrl
      ? [{ type: "http" as const, name: MCP_BRIDGE_SERVER_NAME, url: options.mcpUrl, headers: [] }]
      : [];

    const sessionRes = (await this.ctx.request(acp.methods.agent.session.new, {
      cwd: this.config.SANDBOX_CWD,
      additionalDirectories: [],
      mcpServers,
      _meta: {
        antigravity: {
          systemPrompt: { append: options.systemPrompt },
        },
      },
    })) as unknown as {
      sessionId: string;
      configOptions?: unknown;
      models?: unknown;
    };

    this.sessionId = sessionRes.sessionId;
    this.currentModelId = options.model;
    this.modelRegistry.updateFromSessionModels(sessionRes.models);
    this.modelRegistry.updateFromConfigOptions(sessionRes.configOptions);

    try {
      // `agy` lists each effort level as its own model id but `set_config_option(model)` ignores a
      // `-low|-medium|-high|-xhigh` suffix (verified: it normalizes back to the base id), so the
      // suffix is split off and applied through `thought_level`.
      const { model: baseModel } = this.modelRegistry.splitModelId(options.model);
      const modelRes = (await this.ctx.request(acp.methods.agent.session.setConfigOption, {
        sessionId: this.sessionId,
        configId: "model",
        value: baseModel,
      })) as unknown as { configOptions?: unknown };
      this.modelRegistry.updateFromConfigOptions(modelRes.configOptions);

      const clamped = this.modelRegistry.clampThoughtLevel(baseModel, options.thoughtLevel);
      await this.ctx.request(acp.methods.agent.session.setConfigOption, {
        sessionId: this.sessionId,
        configId: "thought_level",
        value: clamped,
      });

      await this.ctx.request(acp.methods.agent.session.setMode, {
        sessionId: this.sessionId,
        modeId: "default",
      });
    } catch (err) {
      throw mapAcpRequestError(err);
    }
  }

  /**
   * @purpose Re-bind an existing ACP session (Route `session_resume`) instead of replaying history.
   * @rationale Measured on `agy` 1.5.21: `session/resume` with the full `session/new` parameter set
   *   (`cwd` + `additionalDirectories` + `mcpServers`) keeps the provider prefix cache warm
   *   (~2.3k full-price tokens vs ~42k for a transcript replay); omitting `cwd` busts the cache.
   *   `session/load` is deliberately not used: it re-emits historical `agent_message_chunk`
   *   notifications, which would duplicate prior assistant output to the client.
   * @param options Fresh per-worker MCP URL (the gateway's loopback port is per-worker), model,
   *   thought level, and the timeout budget for the resume round-trip.
   * @throws Error mapped via `mapAcpRequestError` when the session no longer exists.
   * @invariants Performs at most `2 + 2` sequential RPCs; skips any RPC whose value already matches.
   */
  public async resumeSession(options: {
    mcpUrl: string | null;
    model: string;
    thoughtLevel: ThoughtLevel;
    sessionId: string;
    timeoutMs: number;
  }): Promise<void> {
    if (!this.ctx) throw new Error("Worker not initialized");

    const mcpServers = options.mcpUrl
      ? [{ type: "http" as const, name: MCP_BRIDGE_SERVER_NAME, url: options.mcpUrl, headers: [] }]
      : [];

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.timeoutMs);
    timer.unref();

    try {
      const resumed = (await Promise.race([
        this.ctx.request(acp.methods.agent.session.resume, {
          sessionId: options.sessionId,
          cwd: this.config.SANDBOX_CWD,
          additionalDirectories: [],
          mcpServers,
        } as never) as unknown as Promise<{ configOptions?: unknown }>,
        new Promise<never>((_, reject) => {
          controller.signal.addEventListener(
            "abort",
            () => reject(new Error(`session/resume timed out after ${options.timeoutMs}ms`)),
            { once: true },
          );
        }),
      ])) as { configOptions?: unknown };

      this.sessionId = options.sessionId;
      this.currentModelId = options.model;
      this.modelRegistry.updateFromConfigOptions(resumed.configOptions);

      const { model: baseModel } = this.modelRegistry.splitModelId(options.model);
      const liveModel = liveConfigValue(resumed.configOptions, "model");
      if (liveModel !== null && liveModel !== baseModel) {
        const modelRes = (await this.ctx.request(acp.methods.agent.session.setConfigOption, {
          sessionId: this.sessionId,
          configId: "model",
          value: baseModel,
        })) as unknown as { configOptions?: unknown };
        this.modelRegistry.updateFromConfigOptions(modelRes.configOptions);
      }

      const clamped = this.modelRegistry.clampThoughtLevel(baseModel, options.thoughtLevel);
      if (liveConfigValue(resumed.configOptions, "thought_level") !== clamped) {
        await this.ctx.request(acp.methods.agent.session.setConfigOption, {
          sessionId: this.sessionId,
          configId: "thought_level",
          value: clamped,
        });
      }
    } catch (err) {
      throw mapAcpRequestError(err);
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * @purpose Execute `session/prompt` on the active session with explicit PROMPT_TIMEOUT_MS guard.
   * @rationale The prompt is passed through `enforcePromptBudget` here, not in the routes: every
   *   route (OpenAI, Anthropic, warm, resume, cold) and therefore every client funnels into this
   *   one call, so a single guard covers all of them and cannot be bypassed by a new route.
   * @param prompt Content blocks for this turn; the last one is the live instruction.
   * @param timeoutMs Turn timeout; defaults to `PROMPT_TIMEOUT_MS`.
   * @returns The turn's stop reason and usage.
   * @invariants Rejects when no session is active or one prompt is already in flight.
   */
  public sendPrompt(
    prompt: acp.ContentBlock[],
    timeoutMs: number = this.config.PROMPT_TIMEOUT_MS,
  ): Promise<PromptOutcome> {
    if (!this.ctx || !this.sessionId) {
      return Promise.reject(new Error("Worker has no active session"));
    }
    if (this.activePromptPromise !== null) {
      return Promise.reject(new Error("Worker already has an active prompt"));
    }
    const { blocks, estimatedTokens, elidedChars } = enforcePromptBudget(prompt);
    if (elidedChars > 0) {
      this.logger.warn(
        { elidedChars, estimatedTokens, budgetTokens: PROMPT_BUDGET_TOKENS, blocks: blocks.length },
        "prompt exceeded the agy token budget; middle sections elided",
      );
    }
    prompt = blocks;
    this.lastUsedAt = Date.now();
    const ctx = this.ctx;
    const sessionId = this.sessionId;

    const promise = new Promise<PromptOutcome>((resolve, reject) => {
      const timer = setTimeout(() => {
        void this.cancel();
        reject(new PromptTimeoutError(`session/prompt timed out after ${timeoutMs}ms`));
      }, timeoutMs);
      timer.unref();

      ctx
        .request(acp.methods.agent.session.prompt, {
          sessionId,
          prompt,
        })
        .then((raw) => {
          clearTimeout(timer);
          this.lastUsedAt = Date.now();
          const res = raw as unknown as { stopReason?: string; usage?: AcpUsagePayload };
          this.lastTurnUsage = res.usage;
          resolve({
            stopReason: res.stopReason ?? "end_turn",
            usage: res.usage,
          });
        })
        .catch((err) => {
          clearTimeout(timer);
          reject(mapAcpRequestError(err));
        });
    }).finally(() => {
      if (this.activePromptPromise === promise) {
        this.activePromptPromise = null;
      }
    });

    this.activePromptPromise = promise;
    return promise;
  }

  /**
   * @purpose Send `session/cancel` JSON-RPC notification to abort an in-flight turn.
   */
  public async cancel(): Promise<void> {
    if (!this.ctx || !this.sessionId) return;
    try {
      await this.ctx.notify(acp.methods.agent.session.cancel, {
        sessionId: this.sessionId,
      });
    } catch (err) {
      this.logger.debug({ err }, "session/cancel notification failed");
    }
  }

  /**
   * @purpose Run `/compact` when context ratio exceeds COMPACTION_THRESHOLD.
   * @rationale `agy` answers `/compact` as a normal prompt turn (verified: it returns `end_turn`
   *   with text like "Nothing to compact yet"), so a `true` session/prompt result does NOT mean the
   *   history was summarized. Success is judged by the reply text, which is why the reply is captured
   *   instead of discarded.
   * @returns `true` only when the agent actually reported a compaction.
   * @invariants A failed compaction leaves the session's context unchanged, so the caller must
   *   destroy the worker rather than reuse a session whose prefix no longer describes it.
   */
  public async compact(): Promise<boolean> {
    if (!this.ctx || !this.sessionId || this.activePromptPromise !== null) return false;
    this.state = "COMPACTING";
    const reply: string[] = [];
    // Routed to a capture sink rather than dropped: `/compact` answers as an ordinary assistant
    // message and that text is the only evidence the agent actually summarized the history.
    const previousSink = this.activeSink;
    this.activeSink = {
      onThoughtChunk: () => {},
      onMessageChunk: (text) => reply.push(text),
    };
    try {
      const outcome = await this.sendPrompt(
        [{ type: "text", text: "/compact" }],
        this.config.COMPACT_TIMEOUT_MS,
      );
      const text = reply.join("").trim().toLowerCase();
      // `agy` answers `/compact` as an ordinary turn (verified: it replies "Nothing to compact yet —
      // this is the start of the conversation." on a fresh session), so a resolved `session/prompt`
      // proves nothing. A real compaction produces summary text; a refusal names the empty case.
      const compacted =
        outcome.stopReason === "end_turn" &&
        text.length > 0 &&
        !/nothing to compact|nothing to summar|already compact|not enough (history|context|content)/.test(
          text,
        );
      if (!compacted) {
        this.logger.warn(
          { replyChars: text.length, stopReason: outcome.stopReason },
          "Compaction did not summarize the session",
        );
      }
      if (this.state === "COMPACTING") {
        this.state = "IDLE";
      }
      return compacted;
    } catch (err) {
      this.logger.warn({ err }, "Background compaction failed");
      return false;
    } finally {
      this.activeSink = previousSink;
    }
  }

  private signalProcessGroup(child: ChildProcessWithoutNullStreams, sig: NodeJS.Signals): void {
    if (process.platform !== "win32" && typeof child.pid === "number" && child.pid > 0) {
      try {
        process.kill(-child.pid, sig);
        return;
      } catch {
        // Fallback to direct child signal if process group already exited
      }
    }
    try {
      child.kill(sig);
    } catch {
      // Ignore already-exited child
    }
  }

  /**
   * @purpose Deterministically close session and terminate child process group (SIGTERM -> grace -> SIGKILL).
   */
  public async destroy(): Promise<void> {
    if (this.destroyPromise) return this.destroyPromise;
    this.destroyPromise = (async () => {
      this.state = "DESTROYING";
      this.activeSink = null;

      if (this.ctx && this.sessionId) {
        try {
          await Promise.race([
            this.ctx.request(acp.methods.agent.session.close, { sessionId: this.sessionId }),
            new Promise((r) => setTimeout(r, this.config.SESSION_CLOSE_TIMEOUT_MS)),
          ]);
        } catch {
          // Ignore close errors during teardown
        }
      }

      const child = this.child;
      if (child) {
        try {
          child.stdin.end();
        } catch {
          // Ignore stdin close errors
        }
        if (child.exitCode === null && !child.killed) {
          this.signalProcessGroup(child, "SIGTERM");
          await new Promise<void>((resolve) => {
            const killTimer = setTimeout(() => {
              if (child.exitCode === null) {
                this.signalProcessGroup(child, "SIGKILL");
              }
              resolve();
            }, this.config.WORKER_SIGKILL_GRACE_MS);
            child.once("exit", () => {
              clearTimeout(killTimer);
              resolve();
            });
          });
        }
      }

      this.state = "TERMINATED";
    })();
    return this.destroyPromise;
  }
}
