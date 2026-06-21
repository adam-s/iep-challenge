import { describe, expect, it } from "vitest";
import { replayARDLifecycle } from "@/lib/machines/ard-lifecycle";
import { SCENARIOS } from "./scenarios";

describe("ARD scenarios — replay matches expected terminal state", () => {
  for (const s of SCENARIOS) {
    it(`${s.slug}: ${s.title}`, () => {
      const r = replayARDLifecycle({
        meetingId: `m-${s.slug}`,
        subtype: s.subtype,
        initialContext: s.initialContext,
        events: s.steps.map((step) => step.event),
      });
      expect(r.state).toBe(s.expectedTerminalState);
    });
  }
});

describe("ARD scenarios — guard rejections are observable via `ignored`", () => {
  // Each scenario declares how many events the guards are expected to refuse.
  // Most happy-path scenarios should refuse zero; the three "blocked" / "rejected"
  // scenarios should refuse exactly the one event that exercises the guard.
  const EXPECTED_IGNORED: Record<string, number> = {
    "recess-blocked-campus-danger": 1, // disagree → recessAllowed rejects
    "recess-blocked-expellable-offense": 1, // disagree → recessAllowed rejects
    "amendment-scope-rejected-placement": 1, // placement change → amendmentInScope rejects
  };
  for (const s of SCENARIOS) {
    const expected = EXPECTED_IGNORED[s.slug] ?? 0;
    it(`${s.slug}: ignored = ${expected}`, () => {
      const r = replayARDLifecycle({
        meetingId: `m-${s.slug}`,
        subtype: s.subtype,
        initialContext: s.initialContext,
        events: s.steps.map((step) => step.event),
      });
      expect(r.ignored.length).toBe(expected);
    });
  }
});
