import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { applyProfileArgs, ensureAgentProfile, resolveProfileDir } from "../../src/acp/profile.js";

const dirs: string[] = [];

const tempDir = async (): Promise<string> => {
  const dir = await mkdtemp(join(tmpdir(), "agy-profile-"));
  dirs.push(dir);
  return dir;
};

afterEach(async () => {
  await Promise.all(dirs.splice(0).map((d) => rm(d, { recursive: true, force: true })));
});

describe("resolveProfileDir", () => {
  it("disables the feature on an empty value", () => {
    expect(resolveProfileDir("")).toBeNull();
    expect(resolveProfileDir("   ")).toBeNull();
  });

  it("expands the home shorthand with the host separator", () => {
    expect(resolveProfileDir("~")).toBe(homedir());
    expect(resolveProfileDir("~/.agy-gateway/profile")).toBe(
      join(homedir(), ".agy-gateway/profile"),
    );
    expect(resolveProfileDir("~\\.agy-gateway\\profile")).toBe(
      join(homedir(), ".agy-gateway\\profile"),
    );
  });

  it("keeps relative paths relative to the process cwd", () => {
    expect(resolveProfileDir("profile")).toBe(join(process.cwd(), "profile"));
  });
});

describe("applyProfileArgs", () => {
  it("appends both flags after the subcommand", () => {
    expect(applyProfileArgs(["acp"], "/p", "zed")).toEqual([
      "acp",
      "--gemini-dir",
      "/p",
      "--agent",
      "zed",
    ]);
  });

  it("is idempotent when the operator pinned either spelling", () => {
    expect(applyProfileArgs(["acp", "--gemini_dir", "/x"], "/p", "zed")).toEqual([
      "acp",
      "--gemini_dir",
      "/x",
      "--agent",
      "zed",
    ]);
    expect(applyProfileArgs(["acp", "--agent", "mine"], "/p", "zed")).toEqual([
      "acp",
      "--agent",
      "mine",
      "--gemini-dir",
      "/p",
    ]);
  });

  it("returns the input untouched when the feature is disabled and never mutates it", () => {
    const input = ["acp"];
    expect(applyProfileArgs(input, null, "zed")).toBe(input);
    applyProfileArgs(input, "/p", "zed");
    expect(input).toEqual(["acp"]);
  });

  it("skips non-acp argv so a test double or wrapper keeps its own arguments", () => {
    const argv = ["-e", "eval(process.env.CODE)"];
    expect(applyProfileArgs(argv, "/p", "zed")).toBe(argv);
  });
});

describe("ensureAgentProfile", () => {
  it("creates the agent file with valid frontmatter and an empty body", async () => {
    const dir = await tempDir();
    expect(await ensureAgentProfile(dir, "zed")).toBe(true);
    const content = await readFile(join(dir, "agents", "zed.md"), "utf8");
    expect(content.startsWith("---\nname: zed\n")).toBe(true);
    expect(content.split("---").length).toBe(3);
  });

  it("never overwrites a user-edited profile", async () => {
    const dir = await tempDir();
    await ensureAgentProfile(dir, "zed");
    const path = join(dir, "agents", "zed.md");
    await writeFile(path, "custom\n", "utf8");
    expect(await ensureAgentProfile(dir, "zed")).toBe(false);
    expect(await readFile(path, "utf8")).toBe("custom\n");
  });
});
