import type { ServerResponse } from "node:http";
import type { WorkerPool } from "../../acp/pool.js";

/**
 * @purpose Handle `GET /healthz` returning process pool diagnostics and readiness status.
 */
export function handleHealth(res: ServerResponse, pool: WorkerPool): void {
  const stats = pool.getStats();
  res.writeHead(200, { "Content-Type": "application/json" });
  res.end(
    JSON.stringify({
      status: "ok",
      pool: stats,
    }),
  );
}
