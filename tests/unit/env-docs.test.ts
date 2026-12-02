import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { loadConfig } from "../../src/config.js";

describe("Environment config parity (src/config.ts <-> .env.example <-> README.md)", () => {
  const configKeys = Object.keys(loadConfig({})).sort();

  const envExampleRaw = readFileSync(resolve(process.cwd(), ".env.example"), "utf8");
  const envExampleKeys = envExampleRaw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith("#") && line.includes("="))
    .map((line) => line.slice(0, line.indexOf("=")).trim())
    .sort();

  const readmeRaw = readFileSync(resolve(process.cwd(), "README.md"), "utf8");

  it("documents every config key in .env.example with no missing or stale keys", () => {
    expect(envExampleKeys).toEqual(configKeys);
  });

  it("documents every config key by name in README.md", () => {
    const missingFromReadme = configKeys.filter((key) => !readmeRaw.includes(`\`${key}\``));
    expect(missingFromReadme).toEqual([]);
  });
});
