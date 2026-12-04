import { describe, expect, it } from "vitest";
import { normalizeRequest } from "../../src/canonical/normalize.js";
import { loadConfig } from "../../src/config.js";

const config = loadConfig({ ...process.env });

const baseReq = (model: string, extra: Record<string, unknown> = {}) => ({
  model,
  messages: [{ role: "user" as const, content: "hi" }],
  ...extra,
});

describe("Effort-suffixed model ids", () => {
  it("maps a -low suffix to base model + low thought level", async () => {
    const icr = await normalizeRequest(baseReq("gemini-4-hydrogen-low") as never, config);
    expect(icr.model).toBe("gemini-4-hydrogen");
    expect(icr.thoughtLevel).toBe("low");
  });

  it("maps -xhigh and -medium suffixes", async () => {
    const xh = await normalizeRequest(baseReq("gemini-4-hydrogen-xhigh") as never, config);
    expect(xh.model).toBe("gemini-4-hydrogen");
    expect(xh.thoughtLevel).toBe("xhigh");

    const md = await normalizeRequest(baseReq("gemini-4-hydrogen-medium") as never, config);
    expect(md.model).toBe("gemini-4-hydrogen");
    expect(md.thoughtLevel).toBe("medium");
  });

  it("leaves a bare model id untouched and uses reasoning_effort", async () => {
    const icr = await normalizeRequest(
      baseReq("gemini-4-hydrogen", { reasoning_effort: "high" }) as never,
      config,
    );
    expect(icr.model).toBe("gemini-4-hydrogen");
    expect(icr.thoughtLevel).toBe("high");
  });

  it("prefers an explicit reasoning_effort over the id suffix", async () => {
    const icr = await normalizeRequest(
      baseReq("gemini-4-hydrogen-low", { reasoning_effort: "high" }) as never,
      config,
    );
    expect(icr.model).toBe("gemini-4-hydrogen");
    expect(icr.thoughtLevel).toBe("high");
  });
});
