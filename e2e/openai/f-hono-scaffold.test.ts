import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  type DevGatewayHandle,
  LOW_MODEL,
  LOW_REASONING_EFFORT,
  startDevGateway,
} from "../helper.js";

describe("E2E F: Scaffold Hono CRUD /users project in /tmp/hono_test", () => {
  const targetDir = "/tmp/hono_test";
  let gw: DevGatewayHandle | undefined;

  beforeAll(async () => {
    rmSync(targetDir, { recursive: true, force: true });
    mkdirSync(targetDir, { recursive: true });
    gw = await startDevGateway();
  }, 30_000);

  afterAll(async () => {
    await gw?.stop();
  });

  it("creates Hono project with package.json and CRUD /users routes", async () => {
    if (!gw) throw new Error("Gateway not started");
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      ...(gw.apiKey ? { Authorization: `Bearer ${gw.apiKey}` } : {}),
    };

    const tools = [
      {
        type: "function",
        function: {
          name: "write_file",
          description: "Write a file inside /tmp/hono_test",
          parameters: {
            type: "object",
            properties: {
              path: {
                type: "string",
                description: "Relative path e.g. package.json or src/index.ts",
              },
              content: { type: "string", description: "File contents" },
            },
            required: ["path", "content"],
          },
        },
      },
    ];

    const messages: Array<Record<string, unknown>> = [
      {
        role: "user",
        content:
          "Use write_file to create 2 minimal files in /tmp/hono_test: 1) package.json (with hono dependency), 2) src/index.ts (Hono app with GET /users, POST /users, PUT /users/:id, DELETE /users/:id).",
      },
    ];

    let lastStatus = 0;
    for (let step = 0; step < 4; step++) {
      const res = await fetch(`${gw.baseUrl}/v1/chat/completions`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          model: LOW_MODEL,
          reasoning_effort: LOW_REASONING_EFFORT,
          parallel_tool_calls: true,
          tools,
          max_tokens: 700,
          messages,
        }),
      });
      lastStatus = res.status;
      const data = (await res.json()) as {
        choices: Array<{
          finish_reason: string;
          message: {
            tool_calls?: Array<{
              id: string;
              type: string;
              function: { name: string; arguments: string };
            }>;
          };
        }>;
      };
      const choice = data.choices?.[0];
      if (choice?.finish_reason !== "tool_calls" || !choice?.message?.tool_calls?.length) {
        break;
      }

      const toolCalls = choice.message.tool_calls;
      messages.push({ role: "assistant", content: null, tool_calls: toolCalls });
      for (const tc of toolCalls) {
        if (tc.function.name === "write_file") {
          const args = JSON.parse(tc.function.arguments) as { path: string; content: string };
          const safePath = resolve(targetDir, args.path.replace(/^\/tmp\/hono_test\/?/, ""));
          if (safePath.startsWith(targetDir)) {
            mkdirSync(dirname(safePath), { recursive: true });
            writeFileSync(safePath, args.content, "utf8");
          }
        }
        messages.push({
          role: "tool",
          tool_call_id: tc.id,
          content: '{"ok":true}',
        });
      }
    }

    const pkgExists = existsSync(resolve(targetDir, "package.json"));
    const srcExists = existsSync(resolve(targetDir, "src/index.ts"));
    const srcText = srcExists ? readFileSync(resolve(targetDir, "src/index.ts"), "utf8") : "";

    const indicators = {
      status200: lastStatus === 200,
      targetDirExists: existsSync(targetDir),
      packageJsonExists: pkgExists,
      srcIndexExists: srcExists,
      hasUsersGet: /\.get\(["']\/users/.test(srcText),
      hasUsersPost: /\.post\(["']\/users/.test(srcText),
      hasUsersPut: /\.put\(["']\/users/.test(srcText),
      hasUsersDelete: /\.delete\(["']\/users/.test(srcText),
    };
    console.info("[PASS_INDICATORS:F]", JSON.stringify(indicators));

    expect(indicators.status200).toBe(true);
    expect(indicators.targetDirExists).toBe(true);
    expect(indicators.packageJsonExists).toBe(true);
    expect(indicators.srcIndexExists).toBe(true);
    expect(indicators.hasUsersGet).toBe(true);
    expect(indicators.hasUsersPost).toBe(true);
    expect(indicators.hasUsersPut).toBe(true);
    expect(indicators.hasUsersDelete).toBe(true);
  }, 60_000);
});
