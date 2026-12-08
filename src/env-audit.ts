import { readFileSync } from "node:fs";

/**
 * @purpose Detect values where the ambient environment and `.env` disagree.
 * @rationale Verified live: `.env` said `LOG_LEVEL=error` yet the service logged at `debug`. The cause
 *   is ordering, not parsing — anything that autoloads `.env` with first-wins semantics keeps a
 *   variable that is already in the environment and ignores the file for it. PM2 had restored
 *   `LOG_LEVEL=debug` from a stale dump, so the file looked authoritative while the process used
 *   `debug`; `COMPACTION_THRESHOLD` and `AGY_PROFILE_DIR` were stale the same way. `.env` now wins
 *   (dotenv `override: true`), which makes the reverse question live: an operator who exports a
 *   variable on purpose — `LOG_LEVEL=fatal pm2 restart` — would be overridden with no signal. So the
 *   divergence is reported rather than silently resolved in either direction.
 * @param dotenvPath Path to the `.env` file.
 * @param env Environment the process actually received.
 * @returns Pairs where the ambient value disagrees with `.env`, in `.env` order. `.env` is what the
 *   process now runs with, so each entry names a value that is being overridden.
 * @invariants Read-only; never throws on a missing file (returns an empty list); ignores blank lines
 *   and `#` comments; compares raw strings so `0.70` vs `0.7` is reported rather than hidden.
 */
export function findEnvShadowing(
  dotenvPath: string,
  env: NodeJS.ProcessEnv,
): Array<{ key: string; dotenvValue: string; ambientValue: string }> {
  let raw: string;
  try {
    raw = readFileSync(dotenvPath, "utf8");
  } catch {
    return [];
  }
  const out: Array<{ key: string; dotenvValue: string; ambientValue: string }> = [];
  for (const line of raw.split("\n")) {
    const trimmed = line.trim();
    if (trimmed === "" || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    const dotenvValue = trimmed.slice(eq + 1);
    const ambientValue = env[key];
    if (ambientValue !== undefined && ambientValue !== dotenvValue) {
      out.push({ key, dotenvValue, ambientValue });
    }
  }
  return out;
}
