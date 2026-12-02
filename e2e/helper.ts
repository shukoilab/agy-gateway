import { type ChildProcess, spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { createServer } from "node:net";
import { resolve } from "node:path";

/**
 * @purpose Shared E2E test harness for `e2e/openai/` that loads `.env`, spawns `pnpm run dev` on an ephemeral port, polls `/healthz`, and guarantees zombie-free teardown.
 */

export const LOW_MODEL = "gemini-4-hydrogen";
export const LOW_REASONING_EFFORT = "low" as const;

export function loadDotEnv(): Record<string, string> {
  const envPath = resolve(process.cwd(), ".env");
  const raw = readFileSync(envPath, "utf8");
  const parsed: Record<string, string> = {};
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim();
    parsed[key] = val;
  }
  return parsed;
}

async function getFreePort(): Promise<number> {
  return new Promise((resolvePort, reject) => {
    const srv = createServer();
    srv.once("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const addr = srv.address();
      const port = addr && typeof addr === "object" ? addr.port : 0;
      srv.close(() => resolvePort(port));
    });
  });
}

export interface DevGatewayHandle {
  baseUrl: string;
  apiKey: string;
  anthropicVersion: string;
  stop: () => Promise<void>;
}

export async function startDevGateway(
  envOverrides: Record<string, string> = {},
): Promise<DevGatewayHandle> {
  const dotEnv = loadDotEnv();
  const port = await getFreePort();
  const host = dotEnv.HOST || "127.0.0.1";
  const apiKey = dotEnv.GATEWAY_API_KEY || "";
  const anthropicVersion = dotEnv.ANTHROPIC_VERSION || "2023-06-01";

  const child: ChildProcess = spawn("pnpm", ["run", "dev"], {
    cwd: process.cwd(),
    detached: true,
    stdio: ["ignore", "pipe", "pipe"],
    env: {
      ...process.env,
      ...dotEnv,
      HOST: host,
      PORT: String(port),
      STANDBY_POOL_SIZE: "1",
      TOOL_BATCH_WINDOW_MS: "150",
      // Route assertions read `x-agy-route`; force it on so tests are hermetic regardless of the
      // developer's production `.env` (which should keep debug headers off).
      EXPOSE_DEBUG_HEADERS: "true",
      LOG_LEVEL: "silent",
      ...envOverrides,
    },
  });

  const baseUrl = `http://${host}:${port}`;
  const headers: Record<string, string> = apiKey ? { Authorization: `Bearer ${apiKey}` } : {};

  // Poll /healthz and /v1/models until ready (max 20s)
  const deadline = Date.now() + 20_000;
  let ready = false;
  while (Date.now() < deadline) {
    try {
      const hRes = await fetch(`${baseUrl}/healthz`);
      if (hRes.ok) {
        const mRes = await fetch(`${baseUrl}/v1/models`, { headers });
        if (mRes.ok) {
          const mBody = (await mRes.json()) as { data?: unknown[] };
          if (Array.isArray(mBody.data) && mBody.data.length > 0) {
            ready = true;
            break;
          }
        }
      }
    } catch {
      // Server not listening yet
    }
    await new Promise((r) => setTimeout(r, 250));
  }

  if (!ready) {
    await killProcessGroup(child);
    throw new Error(`Dev gateway failed to become ready on ${baseUrl}`);
  }

  return {
    baseUrl,
    apiKey,
    anthropicVersion,
    stop: () => killProcessGroup(child),
  };
}

async function killProcessGroup(child: ChildProcess): Promise<void> {
  const pid = child.pid;
  if (!pid) return;
  try {
    process.kill(-pid, "SIGTERM");
  } catch {
    try {
      child.kill("SIGTERM");
    } catch {
      return;
    }
  }

  await new Promise<void>((resolveStop) => {
    const start = Date.now();
    const poll = setInterval(() => {
      try {
        process.kill(-pid, 0);
        if (Date.now() - start >= 2000) {
          try {
            process.kill(-pid, "SIGKILL");
          } catch {
            // Group already gone
          }
          clearInterval(poll);
          resolveStop();
        }
      } catch {
        clearInterval(poll);
        resolveStop();
      }
    }, 50);
  });
}
