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

  it("allows mcp_bridge_* and denies built-in tools in permission gate", () => {
    const options = [
      { optionId: "opt_allow", name: "Allow", kind: "allow_once" as const },
      { optionId: "opt_reject", name: "Reject", kind: "reject_once" as const },
    ];

    const allowRes = evaluatePermissionRequest({
      sessionId: "s1",
      toolCall: { toolCallId: "t1", title: "Run mcp_bridge_get_weather" },
      options,
    });
    expect(allowRes).toEqual({ outcome: { outcome: "selected", optionId: "opt_allow" } });

    const denyRes = evaluatePermissionRequest({
      sessionId: "s1",
      toolCall: { toolCallId: "t2", title: "Run run_command" },
      options,
    });
    expect(denyRes).toEqual({ outcome: { outcome: "selected", optionId: "opt_reject" } });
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
