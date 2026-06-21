import { describe, expect, it } from "vitest";
import { diffCell, summarizeDiff } from "./run-diff";
import type { ExpectResult } from "./expects";
import type {
  AgreementMismatch,
  AgreementResult,
  DerivedView,
  PersonaSnapshotChanged,
  PersonaSnapshotNoChange,
  RenderedView,
} from "../lib/wire";

// Test-data factories. Keep the per-test setup terse; only fields the
// case under test cares about are overridden.

function derived(partial: Partial<DerivedView> = {}): DerivedView {
  return {
    queue: [],
    badges: [],
    visibleStudents: [],
    auditSlice: [],
    decisionsAvailable: [],
    ...partial,
  };
}

function rendered(partial: Partial<RenderedView> = {}): RenderedView {
  return {
    url: "http://localhost/",
    pageTitle: "x",
    visibleHeadings: [],
    queueItems: [],
    actions: [],
    consoleErrors: [],
    ...partial,
  };
}

function agreement(partial: Partial<AgreementResult> = {}): AgreementResult {
  return { ok: true, mismatches: [], ...partial };
}

function changed(partial: Partial<PersonaSnapshotChanged> = {}): PersonaSnapshotChanged {
  return {
    kind: "changed",
    label: "teacher",
    personId: "p1",
    displayName: "T",
    url: "http://localhost/teacher",
    viewport: { w: 1440, h: 900 },
    derived: derived(),
    derivedHash: "h1",
    rendered: rendered(),
    agreement: agreement(),
    navigatedTo: [],
    ...partial,
  };
}

function noChange(
  partial: Partial<PersonaSnapshotNoChange> = {},
): PersonaSnapshotNoChange {
  return {
    kind: "no-change",
    label: "teacher",
    personId: "p1",
    displayName: "T",
    derived: derived(),
    derivedHash: "h1",
    referencesStepIndex: 0,
    navigatedTo: [],
    ...partial,
  };
}

function expectResult(partial: Partial<ExpectResult> = {}): ExpectResult {
  return {
    actor: "teacher",
    kind: "queue.contains",
    marker: "observation-logged",
    passed: true,
    observedMarkers: [],
    ...partial,
  };
}

describe("diffCell", () => {
  describe("same: true cases", () => {
    it("both null → same (no signal fired)", () => {
      const d = diffCell({
        current: null,
        baseline: null,
        personaLabel: "teacher",
      });
      expect(d.same).toBe(true);
      expect(d.reasons).toEqual([]);
    });

    it("two identical changed snapshots → same", () => {
      const s = changed();
      const d = diffCell({
        current: s,
        baseline: { ...s },
        personaLabel: "teacher",
      });
      expect(d.same).toBe(true);
      expect(d.reasons).toEqual([]);
    });

    it("two identical no-change snapshots → same (no reasons)", () => {
      const s = noChange();
      const d = diffCell({
        current: s,
        baseline: { ...s },
        personaLabel: "teacher",
      });
      expect(d.same).toBe(true);
      expect(d.reasons).toEqual([]);
    });

    it("identical expects in different order → same (no reasons)", () => {
      const a = expectResult({ marker: "alpha" });
      const b = expectResult({ marker: "beta" });
      const d = diffCell({
        current: changed(),
        baseline: changed(),
        personaLabel: "teacher",
        currentExpectsForActor: [a, b],
        baselineExpectsForActor: [b, a],
      });
      expect(d.same).toBe(true);
      expect(d.reasons).toEqual([]);
    });

  });

  describe("derived signal", () => {
    it("derivedHash flip → ONLY 'derived' fires (no spurious agreement/expects/etc)", () => {
      // toContain alone would pass for an implementation that returns
      // all 5 reasons for every change. Assert the exact set so any
      // unintended signal trip is caught.
      const d = diffCell({
        current: changed({ derivedHash: "newhash" }),
        baseline: changed({ derivedHash: "oldhash" }),
        personaLabel: "teacher",
      });
      expect(d.same).toBe(false);
      expect(d.reasons).toEqual(["derived"]);
    });

    it("baselineSnapshot is attached so the drawer can render baseline derived", () => {
      const base = changed({ derivedHash: "old" });
      const d = diffCell({
        current: changed({ derivedHash: "new" }),
        baseline: base,
        personaLabel: "teacher",
      });
      expect(d.baselineSnapshot).toBe(base);
    });
  });

  describe("agreement signal", () => {
    it("agreement.ok flip → ONLY 'agreement' fires (derivedHash unchanged)", () => {
      const d = diffCell({
        current: changed({ agreement: agreement({ ok: false }) }),
        baseline: changed({ agreement: agreement({ ok: true }) }),
        personaLabel: "teacher",
      });
      expect(d.reasons).toEqual(["agreement"]);
    });

    it("same mismatch count but different mismatch identities → ONLY 'agreement'", () => {
      const m1: AgreementMismatch = {
        kind: "queue-missing-in-rendered",
        queueKind: "a",
        subjectId: "s1",
      };
      const m2: AgreementMismatch = {
        kind: "queue-missing-in-rendered",
        queueKind: "b",
        subjectId: "s2",
      };
      const d = diffCell({
        current: changed({
          agreement: agreement({ ok: false, mismatches: [m1] }),
        }),
        baseline: changed({
          agreement: agreement({ ok: false, mismatches: [m2] }),
        }),
        personaLabel: "teacher",
      });
      expect(d.reasons).toEqual(["agreement"]);
    });

    it("same mismatch set in different order → no 'agreement' reason", () => {
      const m1: AgreementMismatch = {
        kind: "queue-missing-in-rendered",
        queueKind: "a",
        subjectId: "s1",
      };
      const m2: AgreementMismatch = {
        kind: "queue-missing-in-rendered",
        queueKind: "b",
        subjectId: "s2",
      };
      const d = diffCell({
        current: changed({
          agreement: agreement({ ok: false, mismatches: [m1, m2] }),
        }),
        baseline: changed({
          agreement: agreement({ ok: false, mismatches: [m2, m1] }),
        }),
        personaLabel: "teacher",
      });
      expect(d.reasons).not.toContain("agreement");
    });
  });

  describe("console signal", () => {
    it("new console error → reason includes 'console'", () => {
      const consoleErr: AgreementMismatch = {
        kind: "console-error",
        message: "TypeError: x",
      };
      const d = diffCell({
        current: changed({
          agreement: agreement({ ok: false, mismatches: [consoleErr] }),
        }),
        baseline: changed({ agreement: agreement({ ok: true }) }),
        personaLabel: "teacher",
      });
      // console-error is also an agreement mismatch — both should fire.
      expect(d.reasons).toContain("agreement");
      expect(d.reasons).toContain("console");
    });
  });

  describe("expects signal", () => {
    it("pass→fail flip on the same marker → ONLY 'expects' (snapshots identical)", () => {
      const d = diffCell({
        current: changed(),
        baseline: changed(),
        personaLabel: "teacher",
        currentExpectsForActor: [expectResult({ passed: false })],
        baselineExpectsForActor: [expectResult({ passed: true })],
      });
      expect(d.reasons).toEqual(["expects"]);
    });

    it("observedMarkers changing flips ONLY 'expects' (snapshots identical)", () => {
      // Same pass/fail outcome, but the observation set differs —
      // worth surfacing because it can mask a near-miss regression.
      const d = diffCell({
        current: changed(),
        baseline: changed(),
        personaLabel: "teacher",
        currentExpectsForActor: [
          expectResult({ observedMarkers: ["a", "b"] }),
        ],
        baselineExpectsForActor: [
          expectResult({ observedMarkers: ["a"] }),
        ],
      });
      expect(d.reasons).toEqual(["expects"]);
    });

    it("new expect entry on one side → ONLY 'expects'", () => {
      const d = diffCell({
        current: changed(),
        baseline: changed(),
        personaLabel: "teacher",
        currentExpectsForActor: [expectResult({ marker: "one" })],
        baselineExpectsForActor: [
          expectResult({ marker: "one" }),
          expectResult({ marker: "two" }),
        ],
      });
      expect(d.reasons).toEqual(["expects"]);
    });
  });

  describe("lifecycle signal", () => {
    it("baseline absent, current present → 'lifecycle' only", () => {
      const d = diffCell({
        current: changed(),
        baseline: null,
        personaLabel: "teacher",
      });
      expect(d.reasons).toEqual(["lifecycle"]);
    });

    it("baseline present, current absent → 'lifecycle' only", () => {
      const d = diffCell({
        current: null,
        baseline: changed(),
        personaLabel: "teacher",
      });
      expect(d.reasons).toEqual(["lifecycle"]);
    });

    it("kind flip (changed↔no-change) with same hash → ONLY 'lifecycle'", () => {
      // Both sides have the same derivedHash, so 'derived' must NOT
      // fire. Only the kind flip should signal.
      const d = diffCell({
        current: changed({ derivedHash: "h" }),
        baseline: noChange({ derivedHash: "h" }),
        personaLabel: "teacher",
      });
      expect(d.reasons).toEqual(["lifecycle"]);
    });

    it("lifecycle short-circuits other signals when one side is absent", () => {
      // We don't want a "derived" or "expects" reason when one side
      // is null — the cell isn't really comparable, the lifecycle
      // change is the only honest answer.
      const d = diffCell({
        current: changed({ derivedHash: "h" }),
        baseline: null,
        personaLabel: "teacher",
        currentExpectsForActor: [expectResult()],
        baselineExpectsForActor: [],
      });
      expect(d.reasons).toEqual(["lifecycle"]);
    });
  });
});

describe("summarizeDiff", () => {
  it("counts changedCells and breaks down by reason", () => {
    const summary = summarizeDiff([
      { same: true, reasons: [] },
      { same: false, reasons: ["derived"] },
      { same: false, reasons: ["derived", "expects"] },
      { same: false, reasons: ["lifecycle"] },
    ]);
    expect(summary.totalCells).toBe(4);
    expect(summary.changedCells).toBe(3);
    expect(summary.byReason.derived).toBe(2);
    expect(summary.byReason.expects).toBe(1);
    expect(summary.byReason.lifecycle).toBe(1);
    expect(summary.byReason.agreement).toBe(0);
    expect(summary.byReason.console).toBe(0);
  });

  it("empty input → all zeros", () => {
    const summary = summarizeDiff([]);
    expect(summary.totalCells).toBe(0);
    expect(summary.changedCells).toBe(0);
    expect(Object.values(summary.byReason).every((n) => n === 0)).toBe(true);
  });
});
