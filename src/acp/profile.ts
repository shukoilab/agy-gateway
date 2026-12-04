import { mkdir, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { isAbsolute, join, resolve } from "node:path";

/**
 * @purpose Bootstrap and wire the isolated `agy` profile directory used by every worker.
 * @rationale `agy` loads `$GEMINI_DIR/GEMINI.md` plus every bundled skill/plugin into each request
 *   prompt; a fresh profile with a minimal agent removes ~12k prompt tokens per turn (measured on
 *   `agy` 1.5.23: 16.4k -> 3.9k). `--agent` and `--gemini-dir` are spawn-time flags with no ACP
 *   session-level equivalent (verified: `_meta.antigravity.agent*` and
 *   `disable_default_customizations` are silently ignored over ACP), so they must be injected into
 *   the child argv. Keeping the path in config instead of `.env` makes it portable across machines
 *   and OSes.
 * @invariants Never overwrites an existing agent file; never injects a flag the user already passed.
 */

const AGENT_FILE_TEMPLATE = (name: string): string =>
  `---\nname: ${name}\ndescription: Minimal agent profile for API gateway traffic.\n---\n`;

/**
 * @purpose Resolve the configured profile directory into an absolute path.
 * @param raw `AGY_PROFILE_DIR` value. Empty disables the feature; a leading `~` expands to the
 *   current user's home directory (Windows, macOS and Linux alike).
 * @returns Absolute profile path, or `null` when the feature is disabled.
 */
export function resolveProfileDir(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;
  if (value === "~") return homedir();
  if (value.startsWith("~/") || value.startsWith("~\\")) return join(homedir(), value.slice(2));
  return isAbsolute(value) ? value : resolve(value);
}

/**
 * @purpose Create `<dir>/agents/<name>.md` when absent so `agy --agent <name>` resolves.
 * @rationale `agy` silently falls back to its full default prompt when the named agent is unknown,
 *   which would re-add the token cost without any error. Writing the file first keeps the fast path
 *   deterministic; `flag: "wx"` guarantees a user-edited profile is never clobbered.
 * @param dir Absolute profile directory from {@link resolveProfileDir}.
 * @param agentName Agent id passed to `agy --agent`.
 * @returns `true` when the file was created by this call.
 */
export async function ensureAgentProfile(dir: string, agentName: string): Promise<boolean> {
  await mkdir(join(dir, "agents"), { recursive: true });
  try {
    await writeFile(join(dir, "agents", `${agentName}.md`), AGENT_FILE_TEMPLATE(agentName), {
      flag: "wx",
    });
    return true;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "EEXIST") return false;
    throw err;
  }
}

/**
 * @purpose Append `--gemini-dir` / `--agent` to the `agy` argv unless already present.
 * @rationale Idempotent so an operator who pinned both flags in `AGY_BIN_ARGS` (or a future default
 *   change) never ends up with duplicate flags whose winner depends on the Go flag parser. Both
 *   flags only exist on the `acp` subcommand, so argv without it (a test double, a wrapper script)
 *   is returned untouched.
 * @param args Parsed `AGY_BIN_ARGS`.
 * @param dir Absolute profile directory, or `null` to skip injection.
 * @param agentName Agent id passed to `agy --agent`.
 * @returns New argv array; `args` is never mutated.
 */
export function applyProfileArgs(args: string[], dir: string | null, agentName: string): string[] {
  if (!dir || !args.includes("acp")) return args;
  const out = [...args];
  if (!out.includes("--gemini-dir") && !out.includes("--gemini_dir")) out.push("--gemini-dir", dir);
  if (!out.includes("--agent")) out.push("--agent", agentName);
  return out;
}
