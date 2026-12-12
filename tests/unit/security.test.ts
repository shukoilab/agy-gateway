import { describe, expect, it } from "vitest";
import { evaluatePermissionRequest } from "../../src/acp/permission.js";
import { cleanToolArguments } from "../../src/mcp/bridge.js";
import {
  assertSafeRemoteUrl,
  isPrivateOrReservedIp,
  SsrfBlockedError,
} from "../../src/utils/ssrf.js";

describe("Security Guards (SSRF, Permission Gate, toolSummary Stripping)", () => {
  it("blocks private, loopback, and link-local IPs", async () => {
    expect(isPrivateOrReservedIp("127.0.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("169.254.169.254")).toBe(true);
    expect(isPrivateOrReservedIp("10.0.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("192.168.1.1")).toBe(true);
    expect(isPrivateOrReservedIp("::1")).toBe(true);
    expect(isPrivateOrReservedIp("8.8.8.8")).toBe(false);

    await expect(assertSafeRemoteUrl("http://127.0.0.1:8080/a.png", false)).rejects.toThrow(
      SsrfBlockedError,
    );
    await expect(assertSafeRemoteUrl("http://169.254.169.254/latest", false)).rejects.toThrow(
      SsrfBlockedError,
    );
  });

  it("denies built-in tools and anything not attributable to the bridge", () => {
    const options = [
      { optionId: "opt_allow", name: "Allow", kind: "allow_once" as const },
      { optionId: "opt_reject", name: "Reject", kind: "reject_once" as const },
    ];

    const denyRes = evaluatePermissionRequest({
      sessionId: "s1",
      toolCall: { toolCallId: "t2", title: "Run run_command" },
      options,
    });
    expect(denyRes).toEqual({ outcome: { outcome: "selected", optionId: "opt_reject" } });

    // The generic MCP wrapper name carries no identity on its own; only `rawInput` can attribute it.
    const ambiguous = evaluatePermissionRequest({
      sessionId: "s1",
      toolCall: { toolCallId: "t3", name: "call_mcp_tool", title: "MCP Tool ctx_execute" },
      options,
    });
    expect(ambiguous).toEqual({ outcome: { outcome: "selected", optionId: "opt_reject" } });

    // A foreign MCP server must not inherit the bridge exemption.
    const foreign = evaluatePermissionRequest({
      sessionId: "s1",
      toolCall: {
        toolCallId: "t4",
        name: "call_mcp_tool",
        title: "MCP Tool read_file",
        rawInput: { ServerName: "other", ToolName: "read_file" },
      },
      options,
    });
    expect(foreign).toEqual({ outcome: { outcome: "selected", optionId: "opt_reject" } });
  });

  it("allows the verified agy 1.5.29 bridge payload", () => {
    const options = [
      { optionId: "opt_allow", name: "Allow", kind: "allow_once" as const },
      { optionId: "opt_reject", name: "Reject", kind: "reject_once" as const },
    ];

    // Captured live from `agy` 1.5.29 `session/request_permission`: the tool is the generic
    // `call_mcp_tool`; the server and tool live in `rawInput`. The old prefix check denied it, and
    // `agy` answered "permission check failed for mcp \"bridge/ctx_execute\": user denied permission".
    const allowRes = evaluatePermissionRequest({
      sessionId: "s1",
      toolCall: {
        toolCallId: "call_6189777483661425661",
        title: "MCP Tool ctx_execute",
        name: "call_mcp_tool",
        kind: "execute",
        rawInput: { Arguments: { code: "pwd" }, ServerName: "bridge", ToolName: "ctx_execute" },
      },
      options,
    });
    expect(allowRes).toEqual({ outcome: { outcome: "selected", optionId: "opt_allow" } });
  });

  it("still allows the legacy mcp_bridge_* naming, even when a generic name is present", () => {
    const options = [
      { optionId: "opt_allow", name: "Allow", kind: "allow_once" as const },
      { optionId: "opt_reject", name: "Reject", kind: "reject_once" as const },
    ];

    const byName = evaluatePermissionRequest({
      sessionId: "s1",
      toolCall: { toolCallId: "t1", name: "mcp_bridge_get_weather" },
      options,
    });
    expect(byName).toEqual({ outcome: { outcome: "selected", optionId: "opt_allow" } });

    // Regression: `title` used to be consulted only when `name` was empty, so a generic name hid a
    // legacy title and every such call was denied.
    const byTitle = evaluatePermissionRequest({
      sessionId: "s1",
      toolCall: { toolCallId: "t2", name: "call_mcp_tool", title: "Run mcp_bridge_get_weather" },
      options,
    });
    expect(byTitle).toEqual({ outcome: { outcome: "selected", optionId: "opt_allow" } });
  });

  it("strips agy-injected toolSummary unless declared in client schema", () => {
    const tools = [
      {
        type: "function" as const,
        function: {
          name: "get_weather",
          parameters: { type: "object", properties: { city: { type: "string" } } },
        },
      },
    ];
    const cleaned = cleanToolArguments(
      "get_weather",
      { city: "Jakarta", toolSummary: "Checking weather" },
      tools,
    );
    expect(cleaned).toBe('{"city":"Jakarta"}');
  });
});
