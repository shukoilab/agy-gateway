import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { type DevGatewayHandle, LOW_MODEL, startDevGateway } from "../helper.js";

describe("E2E Anthropic F: Scaffold Hono CRUD /users project in /tmp/hono_test", () => {
  const targetDir = "/tmp/hono_test";
  let gw: DevGatewayHandle | undefined;

  beforeAll(async () => {
    rmSync(targetDir, { recursive: true, force: true });
    mkdirSync(targetDir, { recursive: true });
    gw = await startDevGateway();
  }, 30_000);

  afterAll(async () => {
    await gw?.stop();
    rmSync(targetDir, { recursive: true, force: true });
  });

  it("creates Hono project with package.json and CRUD /users routes via Anthropic endpoint", async () => {
    if (!gw) throw new Error("Gateway not started");
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "anthropic-version": gw.anthropicVersion,
      ...(gw.apiKey ? { "x-api-key": gw.apiKey } : {}),
    };

    const tools = [
      {
        name: "write_file",
        description: "Write a file inside /tmp/hono_test",
        input_schema: {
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
      const res = await fetch(`${gw.baseUrl}/v1/messages`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          model: LOW_MODEL,
          max_tokens: 700,
          thinking: { type: "enabled", budget_tokens: 1024 },
          tools,
          messages,
        }),
      });
      lastStatus = res.status;
      const body = (await res.json()) as {
        stop_reason: string;
        content: Array<{
          type: string;
          id?: string;
          name?: string;
          input?: { path?: string; content?: string };
        }>;
      };

      const toolUseBlocks = (body.content ?? []).filter((b) => b.type === "tool_use");
      if (body.stop_reason !== "tool_use" || toolUseBlocks.length === 0) {
        break;
      }

      for (const blk of toolUseBlocks) {
        if (blk.name === "write_file" && blk.input?.path && typeof blk.input.content === "string") {
          const safePath = resolve(targetDir, blk.input.path.replace(/^\/tmp\/hono_test\/?/, ""));
          if (safePath.startsWith(targetDir)) {
            mkdirSync(dirname(safePath), { recursive: true });
            writeFileSync(safePath, blk.input.content, "utf8");
          }
        }
      }

      messages.push({ role: "assistant", content: body.content });
      messages.push({
        role: "user",
        content: toolUseBlocks.map((blk) => ({
          type: "tool_result",
          tool_use_id: blk.id,
          content: '{"ok":true}',
        })),
      });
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
    console.info("[PASS_INDICATORS:ANTHROPIC_F]", JSON.stringify(indicators));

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
