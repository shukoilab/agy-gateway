import type {
  RequestPermissionRequest,
  RequestPermissionResponse,
} from "@agentclientprotocol/sdk/unstable";
import { MCP_BRIDGE_SERVER_NAME } from "../mcp/protocol.js";

/**
 * @purpose Security isolation gate for ACP `session/request_permission` callbacks.
 * @rationale Prevents `agy` from executing its built-in host tools (`read_file`, `write_file`,
 *   `run_command`, `browser`) while permitting calls proxied to the client through the gateway's
 *   loopback MCP server. Tool identity has moved twice, so both shapes are accepted: `agy` <= 1.5.21
 *   named the tool `mcp_bridge_<tool>`; verified live on `agy` 1.5.29 it instead sends
 *   `name: "call_mcp_tool"` plus `rawInput: { ServerName: "bridge", ToolName: "ctx_execute", ... }`.
 *   The previous prefix check also inspected `title` only when `name` was empty, so the generic name
 *   made every bridge call look foreign: the gate returned `reject_once`, `agy` logged
 *   `Tool confirmation ... approved=false`, and the client saw
 *   `permission check failed for mcp "bridge/ctx_execute": user denied permission`.
 * @invariants Never hardcodes `optionId`; always selects from `params.options` by `kind`.
 */

const LEGACY_MCP_PREFIX = "mcp_bridge_";

function isLegacyBridgeName(value: string | null | undefined): boolean {
  return (
    typeof value === "string" &&
    (value.startsWith(LEGACY_MCP_PREFIX) || value.startsWith(`Run ${LEGACY_MCP_PREFIX}`))
  );
}

/**
 * @purpose Identify a permission request that targets the gateway's own loopback MCP bridge.
 * @param toolCall ACP tool-call details attached to `session/request_permission`.
 * @returns True only when the call is provably an invocation of the gateway bridge.
 * @rationale `ServerName` is written by `agy`'s MCP layer, not by the model's tool arguments, so
 *   matching it cannot be spoofed from the arguments. A bare `call_mcp_tool` name carries no
 *   identity and stays denied.
 * @invariants Denies anything it cannot attribute to the bridge.
 */
function isBridgeToolCall(toolCall: {
  name?: string | null;
  title?: string | null;
  rawInput?: unknown;
}): boolean {
  if (isLegacyBridgeName(toolCall.name) || isLegacyBridgeName(toolCall.title)) return true;

  const raw = toolCall.rawInput;
  if (raw === null || typeof raw !== "object") return false;
  const { ServerName, ToolName } = raw as { ServerName?: unknown; ToolName?: unknown };
  return (
    ServerName === MCP_BRIDGE_SERVER_NAME && typeof ToolName === "string" && ToolName.length > 0
  );
}

/**
 * @purpose Evaluate an ACP permission request and return a compliant RequestPermissionResponse.
 * @param params ACP `session/request_permission` parameters.
 * @returns Permission response selecting `allow_once` for the loopback MCP bridge or
 *   `reject_once` / `cancelled` otherwise.
 */
export function evaluatePermissionRequest(
  params: RequestPermissionRequest,
): RequestPermissionResponse {
  const options = params.options ?? [];

  if (isBridgeToolCall(params.toolCall)) {
    const allowOpt =
      options.find((o) => o.kind === "allow_once") ??
      options.find((o) => o.kind === "allow_always");
    if (allowOpt) {
      return { outcome: { outcome: "selected", optionId: allowOpt.optionId } };
    }
  }

  const rejectOpt =
    options.find((o) => o.kind === "reject_once") ??
    options.find((o) => o.kind === "reject_always");
  if (rejectOpt) {
    return { outcome: { outcome: "selected", optionId: rejectOpt.optionId } };
  }

  return { outcome: { outcome: "cancelled" } };
}
