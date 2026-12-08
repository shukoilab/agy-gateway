import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { findEnvShadowing } from "../../src/env-audit.js";

/**
 * @purpose Lock detection of `.env` values that a process manager silently overrides.
 * @rationale Live defect: `.env` had `LOG_LEVEL=error` and the service still logged at `debug`.
 *   Bun autoloads `.env` with first-wins semantics, so a pre-set variable wins and the file is
 *   ignored for that key; PM2 restored `LOG_LEVEL=debug` from a stale dump. The same dump shadowed
 *   `COMPACTION_THRESHOLD` (`0.70`) and an unexpanded `AGY_PROFILE_DIR`. The detection must survive
 *   exact strings (`0.70` vs `0.7` must be reported, not normalised away).
 */
function writeEnv(contents: string): string {
  const dir = mkdtempSync(join(tmpdir(), "agy-env-audit-"));
  const file = join(dir, ".env");
  writeFileSync(file, contents);
  return file;
}

describe("findEnvShadowing", () => {
  it("reports the three keys that were shadowed live", () => {
    const file = writeEnv(
      [
        "LOG_LEVEL=error",
        "COMPACTION_THRESHOLD=0.7",
        "AGY_PROFILE_DIR=~/.agy-gateway/profile",
        "PORT=8182",
        "# a comment",
        "",
      ].join("\n"),
    );
    const shadowed = findEnvShadowing(file, {
      LOG_LEVEL: "debug",
      COMPACTION_THRESHOLD: "0.70",
      AGY_PROFILE_DIR: "/home/shukoi/.agy-gateway/profile",
      PORT: "8182",
    });
    expect(shadowed.map((s) => s.key)).toEqual([
      "LOG_LEVEL",
      "COMPACTION_THRESHOLD",
      "AGY_PROFILE_DIR",
    ]);
    expect(shadowed[0]).toEqual({
      key: "LOG_LEVEL",
      dotenvValue: "error",
      ambientValue: "debug",
    });
  });

  it("stays silent when `.env` and the environment agree", () => {
    const file = writeEnv("LOG_LEVEL=error\nPORT=8182\n");
    expect(findEnvShadowing(file, { LOG_LEVEL: "error", PORT: "8182" })).toEqual([]);
  });

  it("does not treat an unset variable as shadowed, so defaults still apply", () => {
    const file = writeEnv("LOG_LEVEL=error\n");
    expect(findEnvShadowing(file, {})).toEqual([]);
  });

  it("returns nothing when the file is missing", () => {
    expect(findEnvShadowing("/nonexistent/.env", { LOG_LEVEL: "debug" })).toEqual([]);
  });
});
