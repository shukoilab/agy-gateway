import type {
  RequestPermissionRequest,
  RequestPermissionResponse,
} from "@agentclientprotocol/sdk/unstable";

/**
 * @purpose Security isolation gate for ACP `session/request_permission` callbacks.
 * @rationale Prevents `agy` from executing built-in host tools (`read_file`, `write_file`, `run_command`, `browser`) while permitting client-defined `mcp_bridge_*` tools.
 * @invariants Never hardcodes `optionId`; always selects from `params.options` by `kind`.
 */

const ALLOWED_MCP_PREFIX = "mcp_bridge_";

/**
 * @purpose Evaluate an ACP permission request and return a compliant RequestPermissionResponse.
 * @param params ACP `session/request_permission` parameters.
 * @returns Permission response selecting `allow_once` for `mcp_bridge_*` or `reject_once` / `cancelled` otherwise.
 */
export function evaluatePermissionRequest(
  params: RequestPermissionRequest,
): RequestPermissionResponse {
  const rawToolCall = params.toolCall as unknown as {
    name?: string | null;
    title?: string | null;
  };
  const name = rawToolCall?.name ?? "";
  const title = rawToolCall?.title ?? "";
  const isBridgeTool = name
    ? name.startsWith(ALLOWED_MCP_PREFIX)
    : title.startsWith(ALLOWED_MCP_PREFIX) || title.startsWith(`Run ${ALLOWED_MCP_PREFIX}`);
  const options = params.options ?? [];

  if (isBridgeTool) {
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
