import { type ChildProcessWithoutNullStreams, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { Readable, Writable } from "node:stream";
import * as acp from "@agentclientprotocol/sdk/unstable";
import type { Logger } from "pino";
import { RequestValidationError } from "../canonical/normalize.js";
import type { GatewayConfig } from "../config.js";
import type { AcpUsagePayload } from "../http/streaming/sse-writer.js";
import type { ThoughtLevel } from "../types/canonical.js";
import type { ModelRegistry } from "./models.js";
import { evaluatePermissionRequest } from "./permission.js";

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

export class AgyWorker {
  public readonly id: string;
  public readonly secret: string;
  public state: WorkerState = "NONE";
  public sessionId: string | null = null;
  public configHash: string | null = null;
  public committedHash: string | null = null;
  public expectedToolCallIds: string[] = [];
  public activePromptPromise: Promise<PromptOutcome> | null = null;
  public lastUsedAt = Date.now();
  public contextUsed = 0;
  public contextSize = 1_048_576;

  private readonly config: GatewayConfig;
  private readonly logger: Logger;
  private readonly modelRegistry: ModelRegistry;
  private child: ChildProcessWithoutNullStreams | null = null;
  private ctx: acp.ClientContext | null = null;
  private activeSink: TurnEventSink | null = null;
  private suppressUpdates = false;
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

    const args = this.config.AGY_BIN_ARGS.split(/\s+/).filter(Boolean);
    const child = spawn(this.config.AGY_BIN_PATH, args, {
      cwd: this.config.SANDBOX_CWD,
      stdio: ["pipe", "pipe", "pipe"],
      env: { ...process.env },
      detached: process.platform !== "win32",
    });
    this.child = child;

    child.stderr.on("data", (chunk: Buffer) => {
      const msg = chunk.toString("utf8").trim();
      if (msg) {
        this.logger.debug({ stderr: msg }, "agy stderr");
      }
    });

    child.on("exit", (code, signal) => {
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
          await clientCtx.request(acp.methods.agent.initialize, {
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
          });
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
      if (!this.suppressUpdates) {
        this.activeSink?.onUsageUpdate?.(used, size);
      }
      return;
    }
    if (kind === "config_option_update") {
      this.modelRegistry.updateFromConfigOptions(update.configOptions);
      return;
    }
    if (this.suppressUpdates) return;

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
    };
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
      ? [{ type: "http" as const, name: "bridge", url: options.mcpUrl, headers: [] }]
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
    };

    this.sessionId = sessionRes.sessionId;
    this.currentModelId = options.model;
    this.modelRegistry.updateFromConfigOptions(sessionRes.configOptions);

    try {
      const modelRes = (await this.ctx.request(acp.methods.agent.session.setConfigOption, {
        sessionId: this.sessionId,
        configId: "model",
        value: options.model,
      })) as unknown as { configOptions?: unknown };
      this.modelRegistry.updateFromConfigOptions(modelRes.configOptions);

      const clamped = this.modelRegistry.clampThoughtLevel(options.model, options.thoughtLevel);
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
   * @purpose Execute `session/prompt` on the active session with explicit PROMPT_TIMEOUT_MS guard.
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
   * @purpose Run background `/compact` when context ratio exceeds COMPACTION_THRESHOLD.
   */
  public async compact(): Promise<boolean> {
    if (!this.ctx || !this.sessionId || this.activePromptPromise !== null) return false;
    this.state = "COMPACTING";
    this.suppressUpdates = true;
    try {
      await this.sendPrompt([{ type: "text", text: "/compact" }], this.config.COMPACT_TIMEOUT_MS);
      if (this.state === "COMPACTING") {
        this.state = "IDLE";
      }
      return true;
    } catch (err) {
      this.logger.warn({ err }, "Background compaction failed");
      return false;
    } finally {
      this.suppressUpdates = false;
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
