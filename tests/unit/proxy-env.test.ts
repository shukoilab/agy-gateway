import { describe, expect, it } from "vitest";
import { buildChildEnv } from "../../src/acp/worker.js";
import { loadConfig } from "../../src/config.js";

const PROXY = "http://127.0.0.1:8888";
const BASE = { PATH: "/usr/bin", HOME: "/home/x" };

describe("AGY_HTTP_PROXY", () => {
  it("leaves the child environment untouched when disabled", () => {
    const env = buildChildEnv(BASE, "", "127.0.0.1,localhost");
    expect(env).toEqual(BASE);
    expect(env.HTTP_PROXY).toBeUndefined();
  });

  it("sets every proxy casing plus the bypass list when enabled", () => {
    const env = buildChildEnv(BASE, PROXY, "127.0.0.1,localhost");
    expect(env.HTTP_PROXY).toBe(PROXY);
    expect(env.HTTPS_PROXY).toBe(PROXY);
    expect(env.ALL_PROXY).toBe(PROXY);
    expect(env.http_proxy).toBe(PROXY);
    expect(env.https_proxy).toBe(PROXY);
    expect(env.all_proxy).toBe(PROXY);
    expect(env.NO_PROXY).toBe("127.0.0.1,localhost");
    expect(env.no_proxy).toBe("127.0.0.1,localhost");
  });

  it("never mutates the parent environment", () => {
    const base = { ...BASE };
    buildChildEnv(base, PROXY, "127.0.0.1");
    expect(base).toEqual(BASE);
  });

  it("omits NO_PROXY when the bypass list is empty", () => {
    const env = buildChildEnv(BASE, PROXY, "");
    expect(env.NO_PROXY).toBeUndefined();
    expect(env.no_proxy).toBeUndefined();
  });

  it("defaults to disabled and accepts a valid proxy URL", () => {
    expect(loadConfig({}).AGY_HTTP_PROXY).toBe("");
    expect(loadConfig({ AGY_HTTP_PROXY: PROXY }).AGY_HTTP_PROXY).toBe(PROXY);
  });

  it("drops a non-URL proxy value instead of refusing to boot", () => {
    // A lost proxy degrades egress; a dead process serves nothing. The value is discarded so an old
    // .env copied from another deployment can never stop this gateway from starting.
    expect(loadConfig({ AGY_HTTP_PROXY: "not a url" }).AGY_HTTP_PROXY).toBe("");
  });
});
