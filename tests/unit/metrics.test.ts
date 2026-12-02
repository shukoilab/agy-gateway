import { describe, expect, it } from "vitest";
import { classifyResumeFailure, MetricsRegistry } from "../../src/http/metrics.js";

describe("MetricsRegistry", () => {
  it("counts routes, resume outcomes, and usage independently", () => {
    const m = new MetricsRegistry();
    m.recordRoute("warm_hit");
    m.recordRoute("warm_hit");
    m.recordRoute("session_resume");
    m.recordResumeAttempt();
    m.recordResumeSuccess();
    m.recordResumeAttempt();
    m.recordResumeFailure("not_found");
    m.recordUsage(100, 5000, 12);

    const snap = m.snapshot({ sessions: 3, bytes: 999 });
    expect(snap.route_total).toEqual({
      tool_resume: 0,
      warm_hit: 2,
      session_resume: 1,
      cold_fallback: 0,
    });
    expect(snap.session_resume_attempts_total).toBe(2);
    expect(snap.session_resume_success_total).toBe(1);
    expect(snap.session_resume_failures_total.not_found).toBe(1);
    expect(snap.prompt_tokens_total).toEqual({ full: 100, cached: 5000 });
    expect(snap.completion_tokens_total).toBe(12);
    expect(snap.session_index_entries).toBe(3);
    expect(snap.session_index_bytes).toBe(999);
  });

  it("returns copies so a snapshot cannot mutate live counters", () => {
    const m = new MetricsRegistry();
    m.recordRoute("cold_fallback");
    const snap = m.snapshot({ sessions: 0, bytes: 0 });
    snap.route_total.cold_fallback = 99;
    expect(m.snapshot({ sessions: 0, bytes: 0 }).route_total.cold_fallback).toBe(1);
  });

  it("classifies resume failures into the closed reason set", () => {
    expect(classifyResumeFailure({ code: -32002, message: "Session not found" })).toBe("not_found");
    expect(classifyResumeFailure(new Error("session/resume timed out after 5000ms"))).toBe(
      "timeout",
    );
    expect(classifyResumeFailure(new Error("socket hang up"))).toBe("error");
    expect(classifyResumeFailure("weird")).toBe("error");
  });
});
