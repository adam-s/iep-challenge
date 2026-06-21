import { describe, it, expect } from "vitest";
import { checkAgreement } from "./agreement";
import type { DerivedView } from "./derive";
import type { RenderedView } from "./render";

function rendered(partial: Partial<RenderedView>): RenderedView {
  return {
    url: "http://localhost:3002/",
    pageTitle: "x",
    visibleHeadings: [],
    queueItems: [],
    badges: [],
    actions: [],
    consoleErrors: [],
    pageMode: "queue",
    ...partial,
  };
}

function derived(partial: Partial<DerivedView>): DerivedView {
  return {
    queue: [],
    badges: [],
    visibleStudents: [],
    auditSlice: [],
    decisionsAvailable: [],
    ...partial,
  };
}

describe("checkAgreement", () => {
  it("ok=true when both sides are empty", () => {
    const r = checkAgreement(derived({}), rendered({}));
    expect(r.ok).toBe(true);
    expect(r.mismatches).toEqual([]);
  });

  it("ok=true when queue items match by (kind, subjectId)", () => {
    const r = checkAgreement(
      derived({
        queue: [
          { queueKind: "evaluation-consent_pending", subjectId: "ev-1", label: "x" },
        ],
      }),
      rendered({
        queueItems: [
          { queueKind: "evaluation-consent_pending", subjectId: "ev-1" },
        ],
      }),
    );
    expect(r.ok).toBe(true);
  });

  it("reports a derived item missing in rendered (UI bug class)", () => {
    const r = checkAgreement(
      derived({
        queue: [
          { queueKind: "evaluation-report_drafted", subjectId: "ev-9", label: "x" },
        ],
      }),
      rendered({}),
    );
    expect(r.ok).toBe(false);
    expect(r.mismatches).toContainEqual({
      kind: "queue-missing-in-rendered",
      queueKind: "evaluation-report_drafted",
      subjectId: "ev-9",
    });
  });

  it("reports a rendered item not in derived (derive bug or stale page)", () => {
    const r = checkAgreement(
      derived({}),
      rendered({
        queueItems: [{ queueKind: "evaluation-in_progress", subjectId: "ghost" }],
      }),
    );
    expect(r.ok).toBe(false);
    expect(r.mismatches).toContainEqual({
      kind: "queue-extra-in-rendered",
      queueKind: "evaluation-in_progress",
      subjectId: "ghost",
    });
  });

  it("surfaces every console error", () => {
    const r = checkAgreement(
      derived({}),
      rendered({ consoleErrors: ["a", "b"] }),
    );
    expect(r.ok).toBe(false);
    expect(r.mismatches.filter((m) => m.kind === "console-error")).toHaveLength(
      2,
    );
  });

  it("queue kind disambiguates same subject in different states", () => {
    // Derived expects an in_progress eval; rendered shows the same id but
    // already at report_drafted (a stale read). Both items should be flagged.
    const r = checkAgreement(
      derived({
        queue: [{ queueKind: "evaluation-in_progress", subjectId: "ev-1", label: "x" }],
      }),
      rendered({
        queueItems: [{ queueKind: "evaluation-report_drafted", subjectId: "ev-1" }],
      }),
    );
    expect(r.ok).toBe(false);
    expect(r.mismatches).toHaveLength(2);
  });

  it("ok=true when badges match by (badgeKind, subjectId)", () => {
    const r = checkAgreement(
      derived({
        badges: [{ badgeKind: "reed-captured", subjectId: "ev-1" }],
      }),
      rendered({
        badges: [{ badgeKind: "reed-captured", subjectId: "ev-1" }],
      }),
    );
    expect(r.ok).toBe(true);
    expect(r.mismatches).toEqual([]);
  });

  it("flags a derived badge that the rendered surface didn't show", () => {
    // The cm captured REED but the observer shell forgot to render the
    // sub-state pill — the cross-persona effect would be invisible.
    const r = checkAgreement(
      derived({
        badges: [{ badgeKind: "reed-captured", subjectId: "ev-1" }],
      }),
      rendered({}),
    );
    expect(r.ok).toBe(false);
    expect(r.mismatches).toEqual([
      { kind: "badge-missing-in-rendered", badgeKind: "reed-captured", subjectId: "ev-1" },
    ]);
  });

  it("flags a rendered badge that derive didn't produce", () => {
    // Stale page or a UI bug claiming REED is captured when it isn't.
    const r = checkAgreement(
      derived({}),
      rendered({
        badges: [{ badgeKind: "reed-captured", subjectId: "ev-1" }],
      }),
    );
    expect(r.ok).toBe(false);
    expect(r.mismatches).toEqual([
      { kind: "badge-extra-in-rendered", badgeKind: "reed-captured", subjectId: "ev-1" },
    ]);
  });
});
