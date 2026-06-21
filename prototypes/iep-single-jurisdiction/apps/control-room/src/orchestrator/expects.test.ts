import { describe, expect, it } from "vitest";
import { evaluateExpects } from "./expects";
import type { PersonaSnapshot } from "./snapshotter";

// Phase 1B: expects evaluates against `derived.queue` /
// `derived.badges` (the source of truth per
// .claude/reference/iteration-loop.md). Tests build PersonaSnapshot
// values via the discriminated-union "changed" shape; populate
// derived to exercise the matchers.

function snapshot(
  partial: Partial<PersonaSnapshot> & { label: string },
): PersonaSnapshot {
  const merged = {
    kind: "changed" as const,
    personId: "p1",
    displayName: "test",
    url: "http://localhost:3003/",
    viewport: { w: 1440, h: 900 },
    derived: {
      queue: [],
      badges: [],
      visibleStudents: [],
      auditSlice: [],
      decisionsAvailable: [],
    },
    derivedHash: "fixture0000000000",
    rendered: {
      url: "http://localhost:3003/",
      pageTitle: "",
      visibleHeadings: [],
      queueItems: [],
      badges: [],
      actions: [],
      consoleErrors: [],
      pageMode: "queue" as const,
    },
    agreement: { ok: true, mismatches: [] },
    navigatedTo: [],
    ...partial,
  };
  return merged as PersonaSnapshot;
}

describe("evaluateExpects", () => {
  it("returns [] for empty entries", () => {
    expect(evaluateExpects([], [])).toEqual([]);
    expect(evaluateExpects(undefined, [])).toEqual([]);
  });

  it("queue.contains passes when the actor's derived view has the kind", () => {
    const snaps = [
      snapshot({
        label: "case_manager",
        derived: {
          queue: [
            {
              queueKind: "evaluation-consent_pending",
              subjectId: "a",
              label: "eval",
            },
          ],
          badges: [],
          visibleStudents: [],
          auditSlice: [],
          decisionsAvailable: [],
        },
      }),
    ];
    const result = evaluateExpects(
      [
        {
          actor: "case_manager",
          kind: "queue.contains",
          queueKind: "evaluation-consent_pending",
        },
      ],
      snaps,
    );
    expect(result).toEqual([
      {
        actor: "case_manager",
        kind: "queue.contains",
        marker: "evaluation-consent_pending",
        passed: true,
        observedMarkers: ["evaluation-consent_pending"],
      },
    ]);
  });

  it("queue.contains fails when no observed item matches", () => {
    const snaps = [snapshot({ label: "case_manager" })];
    const [result] = evaluateExpects(
      [
        {
          actor: "case_manager",
          kind: "queue.contains",
          queueKind: "evaluation-consent_pending",
        },
      ],
      snaps,
    );
    expect(result.passed).toBe(false);
    expect(result.observedMarkers).toEqual([]);
  });

  it("queue.absent is the inverse of contains", () => {
    const snaps = [
      snapshot({
        label: "guardian",
        derived: {
          queue: [
            {
              queueKind: "notice-pending",
              subjectId: "n1",
              label: "notice",
            },
          ],
          badges: [],
          visibleStudents: [],
          auditSlice: [],
          decisionsAvailable: [],
        },
      }),
    ];
    const [presentAbsent, missingAbsent] = evaluateExpects(
      [
        { actor: "guardian", kind: "queue.absent", queueKind: "notice-pending" },
        {
          actor: "guardian",
          kind: "queue.absent",
          queueKind: "evaluation-consent_pending",
        },
      ],
      snaps,
    );
    expect(presentAbsent.passed).toBe(false);
    expect(missingAbsent.passed).toBe(true);
  });

  it("missing actor in snapshots produces empty observedMarkers", () => {
    const result = evaluateExpects(
      [
        {
          actor: "case_manager",
          kind: "queue.contains",
          queueKind: "evaluation-consent_pending",
        },
      ],
      [],
    );
    expect(result[0].observedMarkers).toEqual([]);
    expect(result[0].passed).toBe(false);
  });

  it("badge.contains operates on derived.badges", () => {
    const snaps = [
      snapshot({
        label: "case_manager",
        derived: {
          queue: [],
          badges: [{ badgeKind: "reed-captured", subjectId: "e1" }],
          visibleStudents: [],
          auditSlice: [],
          decisionsAvailable: [],
        },
      }),
    ];
    const [present] = evaluateExpects(
      [
        {
          actor: "case_manager",
          kind: "badge.contains",
          badgeKind: "reed-captured",
        },
      ],
      snaps,
    );
    expect(present.passed).toBe(true);
    expect(present.observedMarkers).toEqual(["reed-captured"]);
  });

  it("evaluates expects against no-change snapshots (derived still present)", () => {
    // Phase 1B insight: even when rendered is skipped, derived is
    // captured and expects can still assert against it. Otherwise
    // every no-change cell with a changed-but-correct queue state
    // would fail.
    const noChangeSnap: PersonaSnapshot = {
      kind: "no-change",
      label: "case_manager",
      personId: "p1",
      displayName: "test",
      derived: {
        queue: [
          {
            queueKind: "evaluation-consent_pending",
            subjectId: "a",
            label: "eval",
          },
        ],
        badges: [],
        visibleStudents: [],
        auditSlice: [],
        decisionsAvailable: [],
      },
      derivedHash: "fixture0000000000",
      referencesStepIndex: 0,
      navigatedTo: [],
    };
    const [result] = evaluateExpects(
      [
        {
          actor: "case_manager",
          kind: "queue.contains",
          queueKind: "evaluation-consent_pending",
        },
      ],
      [noChangeSnap],
    );
    expect(result.passed).toBe(true);
  });

  describe("audit.contains / audit.absent", () => {
    function withAudit(verbs: string[]) {
      return snapshot({
        label: "auditor",
        derived: {
          queue: [],
          badges: [],
          visibleStudents: [],
          auditSlice: verbs.map((kind, i) => ({
            kind,
            subjectId: `s${i}`,
            occurredAt: "2026-05-17T20:00:00.000Z",
          })),
          decisionsAvailable: [],
        },
      });
    }

    it("contains: passes when verb is in auditSlice", () => {
      const [r] = evaluateExpects(
        [{ actor: "auditor", kind: "audit.contains", auditVerb: "pwn.sent" }],
        [withAudit(["pwn.sent", "ard.recorded"])],
      );
      expect(r.passed).toBe(true);
      expect(r.marker).toBe("pwn.sent");
      expect(r.observedMarkers).toEqual(["pwn.sent", "ard.recorded"]);
    });

    it("contains: fails when verb is absent", () => {
      const [r] = evaluateExpects(
        [{ actor: "auditor", kind: "audit.contains", auditVerb: "pwn.sent" }],
        [withAudit(["ard.recorded"])],
      );
      expect(r.passed).toBe(false);
      expect(r.observedMarkers).toEqual(["ard.recorded"]);
    });

    it("absent: passes when verb is missing", () => {
      const [r] = evaluateExpects(
        [
          {
            actor: "auditor",
            kind: "audit.absent",
            auditVerb: "discipline.short_removal_recorded",
          },
        ],
        [withAudit(["pwn.sent"])],
      );
      expect(r.passed).toBe(true);
    });

    it("absent: fails when verb is present", () => {
      const [r] = evaluateExpects(
        [{ actor: "auditor", kind: "audit.absent", auditVerb: "pwn.sent" }],
        [withAudit(["pwn.sent"])],
      );
      expect(r.passed).toBe(false);
    });

    it("non-auditor actors evaluate against their own (empty) slice", () => {
      // The teacher's snapshot has no auditSlice (derive.ts gives them []).
      // audit.contains for teacher should fail every time — the workflow
      // author must declare the auditor (or admin) as the observer.
      const teacher = snapshot({ label: "teacher" });
      const [r] = evaluateExpects(
        [{ actor: "teacher", kind: "audit.contains", auditVerb: "pwn.sent" }],
        [teacher],
      );
      expect(r.passed).toBe(false);
      expect(r.observedMarkers).toEqual([]);
    });

    it("absent passes vacuously when actor's snapshot is missing", () => {
      // No snapshot for "auditor" in this run — observedMarkers is
      // empty, so audit.absent succeeds. Matches the existing
      // queue.absent / badge.absent semantics.
      const [r] = evaluateExpects(
        [{ actor: "auditor", kind: "audit.absent", auditVerb: "pwn.sent" }],
        [],
      );
      expect(r.passed).toBe(true);
    });

    it("evaluator reads from auditSlice — NOT badges (source separation)", () => {
      // Mutation guard: if a regression flips the evaluator to read
      // from snap.derived.badges instead of auditSlice, the same
      // marker string showing up in badges (but not auditSlice)
      // would silently make audit.contains pass. Catch that by
      // putting the verb ONLY in badges and asserting it fails.
      const auditorWithBadgeOnly = snapshot({
        label: "auditor",
        derived: {
          queue: [],
          badges: [{ badgeKind: "pwn.sent", subjectId: "s0" }],
          visibleStudents: [],
          auditSlice: [],
          decisionsAvailable: [],
        },
      });
      const [r] = evaluateExpects(
        [{ actor: "auditor", kind: "audit.contains", auditVerb: "pwn.sent" }],
        [auditorWithBadgeOnly],
      );
      expect(r.passed).toBe(false);
      expect(r.observedMarkers).toEqual([]);
    });
  });
});
