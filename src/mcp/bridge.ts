import { randomBytes } from "node:crypto";
import { canonicalJsonStringify } from "../canonical/hash.js";
import type { OpenAIToolCall, ToolDefinition } from "../types/openai.js";
import { constantTimeEquals } from "../utils/crypto.js";
import { SETTLE_MS } from "./protocol.js";

/**
 * @purpose Loopback Reverse-MCP Tool Bridge managing tool suspension, micro-batching, `toolSummary` stripping, and Route 1 resumption.
 * @rationale Bridges stateful `agy` MCP `tools/call` requests with stateless OpenAI `finish_reason: "tool_calls"` and follow-up `role: "tool"` turns.
 * @invariants Every DeferredToolCall has an explicit timeout timer; all timers are cleared on resolve, reject, or worker teardown.
 */

export interface McpToolResult {
  content: Array<{ type: "text"; text: string }>;
  isError: boolean;
}

export interface DeferredToolCall {
  toolCallId: string;
  workerId: string;
  toolName: string;
  argumentsJson: string;
  resolve: (result: McpToolResult) => void;
  reject: (err: Error) => void;
  timeoutTimer: NodeJS.Timeout;
}

interface WorkerBridgeRegistration {
  workerId: string;
  secret: string;
  tools: ToolDefinition[];
  parallelToolCalls: boolean;
  suspendedTimeoutMs: number;
  batchBuffer: DeferredToolCall[];
  batchTimer: NodeJS.Timeout | null;
  /** Idle period after the last `tools/call` before the batch is considered complete. */
  settleMs: number;
  onFlushBatch: ((calls: OpenAIToolCall[]) => void) | null;
  onTimeout: (() => void) | null;
}

function generateToolCallId(): string {
  return `call_${randomBytes(12).toString("hex")}`;
}

/**
 * @purpose Strip `agy`-injected `toolSummary` from tool arguments unless explicitly declared in the client's tool JSON schema.
 * @param toolName Tool name.
 * @param rawArgs Raw arguments object from MCP `tools/call`.
 * @param tools Registered OpenAI tool definitions.
 * @returns Deterministically serialized JSON string.
 */
export function cleanToolArguments(
  toolName: string,
  rawArgs: Record<string, unknown>,
  tools: ToolDefinition[],
): string {
  const def = tools.find((t) => t.function.name === toolName);
  const props = def?.function.parameters?.properties as Record<string, unknown> | undefined;
  const schemaHasToolSummary = props !== undefined && Object.hasOwn(props, "toolSummary");

  if (!schemaHasToolSummary && Object.hasOwn(rawArgs, "toolSummary")) {
    const cleaned = { ...rawArgs };
    delete cleaned.toolSummary;
    return canonicalJsonStringify(cleaned);
  }
  return canonicalJsonStringify(rawArgs);
}

export class ReverseMcpBridge {
  private readonly workers = new Map<string, WorkerBridgeRegistration>();
  private readonly suspendedByToolCallId = new Map<string, DeferredToolCall>();

  public registerWorker(
    workerId: string,
    secret: string,
    tools: ToolDefinition[],
    options: {
      parallelToolCalls: boolean;
      suspendedTimeoutMs: number;
    },
  ): void {
    this.workers.set(workerId, {
      workerId,
      secret,
      tools,
      parallelToolCalls: options.parallelToolCalls,
      suspendedTimeoutMs: options.suspendedTimeoutMs,
      batchBuffer: [],
      batchTimer: null,
      settleMs: SETTLE_MS,
      onFlushBatch: null,
      onTimeout: null,
    });
  }

  public setTurnCallbacks(
    workerId: string,
    onFlushBatch: (calls: OpenAIToolCall[]) => void,
    onTimeout: () => void,
  ): void {
    const reg = this.workers.get(workerId);
    if (!reg) return;
    reg.onFlushBatch = onFlushBatch;
    reg.onTimeout = onTimeout;
  }

  public verifySecret(workerId: string, secret: string): boolean {
    const reg = this.workers.get(workerId);
    return reg !== undefined && constantTimeEquals(reg.secret, secret);
  }

  public listTools(workerId: string): Array<{
    name: string;
    description: string;
    inputSchema: Record<string, unknown>;
  }> {
    const reg = this.workers.get(workerId);
    if (!reg) return [];
    return reg.tools.map((t) => ({
      name: t.function.name,
      description: t.function.description ?? "",
      inputSchema: t.function.parameters ?? { type: "object", properties: {} },
    }));
  }

  /**
   * @purpose Suspend an incoming MCP `tools/call` until the OpenAI client returns `role: "tool"` or timeout occurs.
   * @param workerId Target worker ID.
   * @param toolName Invoked tool name.
   * @param rawArgs Raw arguments object.
   * @returns Promise resolving to McpToolResult when Route 1 resumes.
   */
  public suspendToolCall(
    workerId: string,
    toolName: string,
    rawArgs: Record<string, unknown>,
  ): Promise<McpToolResult> {
    const reg = this.workers.get(workerId);
    if (!reg) {
      return Promise.reject(new Error(`Unknown worker ${workerId}`));
    }

    const toolCallId = generateToolCallId();
    const argumentsJson = cleanToolArguments(toolName, rawArgs, reg.tools);

    return new Promise<McpToolResult>((resolve, reject) => {
      const timeoutTimer = setTimeout(() => {
        this.suspendedByToolCallId.delete(toolCallId);
        reject(new Error(`Tool execution timed out after ${reg.suspendedTimeoutMs}ms`));
        reg.onTimeout?.();
      }, reg.suspendedTimeoutMs);

      const deferred: DeferredToolCall = {
        toolCallId,
        workerId,
        toolName,
        argumentsJson,
        resolve,
        reject,
        timeoutTimer,
      };

      this.suspendedByToolCallId.set(toolCallId, deferred);
      reg.batchBuffer.push(deferred);

      if (!reg.parallelToolCalls) {
        // The client answers tool calls one turn at a time anyway; no coalescing to do.
        this.flushBatch(reg);
      } else {
        // Drain: push the deadline forward on every pending call, so the batch is flushed only once
        // the sibling fan-out has actually stopped. A fixed window started on the first call would
        // split a slow fan-out in two, and the route drops every flush after the first.
        if (reg.batchTimer) clearTimeout(reg.batchTimer);
        reg.batchTimer = setTimeout(() => {
          reg.batchTimer = null;
          this.flushBatch(reg);
        }, reg.settleMs);
      }
    });
  }

  private flushBatch(reg: WorkerBridgeRegistration): void {
    if (reg.batchTimer) {
      clearTimeout(reg.batchTimer);
      reg.batchTimer = null;
    }
    if (reg.batchBuffer.length === 0) return;

    const batch = reg.batchBuffer.splice(0, reg.batchBuffer.length);
    const openAiCalls: OpenAIToolCall[] = batch.map((d) => ({
      id: d.toolCallId,
      type: "function",
      function: {
        name: d.toolName,
        arguments: d.argumentsJson,
      },
    }));

    reg.onFlushBatch?.(openAiCalls);
  }

  /**
   * @purpose Check if all given toolCallIds are suspended on the same worker.
   * @param toolCallIds Array of tool_call_id strings from trailing `role: "tool"` messages.
   * @returns Worker ID if all match the same worker, or null otherwise.
   */
  public findWorkerForToolCalls(toolCallIds: string[]): string | null {
    if (toolCallIds.length === 0) return null;
    let matchedWorkerId: string | null = null;
    for (const id of toolCallIds) {
      const deferred = this.suspendedByToolCallId.get(id);
      if (!deferred) return null;
      if (matchedWorkerId === null) {
        matchedWorkerId = deferred.workerId;
      } else if (matchedWorkerId !== deferred.workerId) {
        return null;
      }
    }
    return matchedWorkerId;
  }

  /**
   * @purpose Find any worker holding a subset of the given toolCallIds (for orphan cleanup on partial mismatch).
   */
  public findAnyWorkerForToolCalls(toolCallIds: string[]): string | null {
    for (const id of toolCallIds) {
      const deferred = this.suspendedByToolCallId.get(id);
      if (deferred) return deferred.workerId;
    }
    return null;
  }

  /**
   * @purpose Resolve suspended tool calls for Route 1 resumption.
   * @param results Array of `{ toolCallId, content }`.
   */
  public resolveToolCalls(results: Array<{ toolCallId: string; content: string }>): void {
    for (const item of results) {
      const deferred = this.suspendedByToolCallId.get(item.toolCallId);
      if (!deferred) continue;
      this.suspendedByToolCallId.delete(item.toolCallId);
      clearTimeout(deferred.timeoutTimer);
      deferred.resolve({
        content: [{ type: "text", text: item.content }],
        isError: false,
      });
    }
  }

  /**
   * @purpose Abort and clean up all pending tool calls for a worker.
   */
  public unregisterWorker(workerId: string, reason = "Worker destroyed"): void {
    const reg = this.workers.get(workerId);
    if (reg) {
      if (reg.batchTimer) {
        clearTimeout(reg.batchTimer);
        reg.batchTimer = null;
      }
      reg.batchBuffer = [];
      this.workers.delete(workerId);
    }

    for (const [id, deferred] of this.suspendedByToolCallId.entries()) {
      if (deferred.workerId === workerId) {
        this.suspendedByToolCallId.delete(id);
        clearTimeout(deferred.timeoutTimer);
        deferred.reject(new Error(reason));
      }
    }
  }
}
