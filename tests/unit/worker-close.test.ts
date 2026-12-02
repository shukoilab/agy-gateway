import { createServer } from "node:net";
import type { Logger } from "pino";
import { describe, expect, it, vi } from "vitest";
import { ModelRegistry } from "../../src/acp/models.js";
import { AgyWorker } from "../../src/acp/worker.js";
import { loadConfig } from "../../src/config.js";

const MOCK_ACP_SCRIPT = `
const { createInterface } = require("node:readline");
const rl = createInterface({ input: process.stdin });
rl.on("line", (line) => {
  if (!line.trim()) return;
  const msg = JSON.parse(line);
  if (msg.method === "initialize") {
    process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: msg.id, result: { protocolVersion: 1 } }) + "\\n");
  } else if (msg.method === "session/new") {
    process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: msg.id, result: { sessionId: "s1", configOptions: [] } }) + "\\n");
  } else if (msg.method === "session/set_config_option" || msg.method === "session/set_mode" || msg.method === "session/close") {
    process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: msg.id, result: {} }) + "\\n");
  } else if (msg.method === "session/prompt") {
    if (process.env.DROP_ON_PROMPT === "1") {
      process.exit(0);
    }
  }
});
`;

function createSpyLogger() {
  const warn = vi.fn();
  const debug = vi.fn();
  const logger = {
    warn,
    debug,
    info: vi.fn(),
    error: vi.fn(),
    child: () => logger,
  } as unknown as Logger;
  return { logger, warn, debug };
}

describe("AgyWorker ACP connection close handling", () => {
  it("logs expected teardown at debug (not warn) when destroy() is called", async () => {
    const { logger, warn, debug } = createSpyLogger();
    const config = loadConfig({
      ...process.env,
      AGY_BIN_PATH: process.execPath,
      AGY_BIN_ARGS: `-e ${JSON.stringify(MOCK_ACP_SCRIPT)}`,
      SANDBOX_CWD: process.cwd(),
    });
    // Use spawn args directly by passing -e via node: test with a simple inline script
    const worker = new AgyWorker(
      { ...config, AGY_BIN_ARGS: "-e process.stdin.resume()" },
      logger,
      new ModelRegistry(),
    );

    // Manually test with real mock script via -e without spaces in AGY_BIN_ARGS:
    // Use a data/env-driven script: node -e eval(process.env.MOCK_SCRIPT)
    process.env.MOCK_ACP_CODE = MOCK_ACP_SCRIPT;
    const w = new AgyWorker(
      { ...config, AGY_BIN_ARGS: "-e eval(process.env.MOCK_ACP_CODE)" },
      logger,
      new ModelRegistry(),
    );
    expect(worker.state).toBe("NONE");

    await w.initialize();
    expect(w.state).toBe("STANDBY");

    await w.destroy();
    expect(w.state).toBe("TERMINATED");
    expect(warn).not.toHaveBeenCalled();
    expect(debug).toHaveBeenCalledWith(
      expect.objectContaining({ reason: "expected_teardown" }),
      "ACP connection closed",
    );
  });

  it("logs unexpected premature drop at warn with inFlight=true and rejects sendPrompt", async () => {
    const { logger, warn } = createSpyLogger();
    process.env.MOCK_ACP_CODE = MOCK_ACP_SCRIPT;
    process.env.DROP_ON_PROMPT = "1";

    const config = loadConfig({
      ...process.env,
      AGY_BIN_PATH: process.execPath,
      AGY_BIN_ARGS: "-e eval(process.env.MOCK_ACP_CODE)",
      SANDBOX_CWD: process.cwd(),
    });

    const w = new AgyWorker(config, logger, new ModelRegistry());
    await w.initialize();
    await w.createSession({
      mcpUrl: null,
      systemPrompt: "test",
      model: "gemini-4-hydrogen",
      thoughtLevel: "low",
    });
    w.state = "GENERATING";

    await expect(w.sendPrompt([{ type: "text", text: "hello" }])).rejects.toThrow(
      "ACP connection closed",
    );

    // Allow connectWith catch microtask to settle
    await new Promise((r) => setTimeout(r, 50));
    expect(w.state).toBe("TERMINATED");
    expect(warn).toHaveBeenCalledWith(
      expect.objectContaining({ state: "GENERATING" }),
      "Unexpected ACP connection closed",
    );

    delete process.env.DROP_ON_PROMPT;
    void createServer;
  });
});
