import { describe, expect, it } from "vitest";
import { validateForFinalization } from "./finalization-gate";
import type { GoalRow } from "./goal-validator";
import { REQUIRED_SPECIAL_FACTORS } from "./machine";
import { initialArdSnapshot, nextArdSnapshot } from "./transition";

// Build a snapshot whose recordingGate passes: all four required roles
// signed + agreed, all six special factors marked considered. The
// happy-path "admits compile_deliberations" test in machine.test.ts
// uses the same shape; we replicate it here so finalization-gate tests
// don't have to import from machine.test.ts.
function makeRecordingReadySnapshot() {
  const now = "2026-05-13T10:00:00Z";
  let snap = initialArdSnapshot({
    meetingId: "m-1",
    subtype: "annual",
    participants: [
      {
        personId: "lea-1",
        requiredRole: "lea_representative",
        attendedAt: now,
        signatureAt: now,
        agreement: "agree",
      },
      {
        personId: "parent-1",
        requiredRole: "parent",
        attendedAt: now,
        signatureAt: now,
        agreement: "agree",
      },
      {
        personId: "gened-1",
        requiredRole: "gen_ed_teacher",
        attendedAt: now,
        signatureAt: now,
        agreement: "agree",
      },
      {
        personId: "sped-1",
        requiredRole: "special_ed_teacher",
        attendedAt: now,
        signatureAt: now,
        agreement: "agree",
      },
    ],
  });

  snap = nextArdSnapshot(snap, {
    type: "send_notice",
    sentAt: now,
    actorPersonId: "lea-1",
  });
  snap = nextArdSnapshot(snap, {
    type: "convene_meeting",
    conveneAt: now,
    actorPersonId: "lea-1",
  });
  snap = nextArdSnapshot(snap, {
    type: "consensus_reached",
    at: now,
    actorPersonId: "lea-1",
  });
  snap = nextArdSnapshot(snap, {
    type: "sign_agreement",
    at: now,
    actorPersonId: "lea-1",
  });
  snap = nextArdSnapshot(snap, {
    type: "record_meeting",
    recordedAt: now,
    actorPersonId: "lea-1",
    specialFactors: Object.fromEntries(
      REQUIRED_SPECIAL_FACTORS.map((k) => [k, true]),
    ),
  });
  return snap;
}

const completeFields = {
  timeframe: "By the end of the 36-week IEP cycle",
  conditions: "Given a 4th-grade passage",
  behavior: "the student will identify the main idea",
  criterion: "with 80% accuracy across 4 of 5 weekly probes",
};

function completeGoal(id = "g-1"): GoalRow {
  return {
    id,
    domain: "reading",
    baseline: "Identifies main idea in 30% of grade-level passages",
    target: "Identifies main idea in 80% of grade-level passages",
    measurementMethod: "weekly curriculum-based probe",
    metadata: { fields: completeFields },
  };
}

describe("validateForFinalization", () => {
  it("passes when both gates pass — happy path", () => {
    const snap = makeRecordingReadySnapshot();
    const result = validateForFinalization(snap, [completeGoal()]);
    expect(result).toEqual({ ok: true });
  });

  it("fails with the OBL-011 'no goals' reason when goals[] is empty", () => {
    const snap = makeRecordingReadySnapshot();
    const result = validateForFinalization(snap, []);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reasons).toEqual([
        "OBL-011: no measurable annual goals on this IEP",
      ]);
      expect(result.perGoal).toEqual([]);
    }
  });

  it("fails with per-goal detail when one goal is incomplete", () => {
    const snap = makeRecordingReadySnapshot();
    const result = validateForFinalization(snap, [
      completeGoal(),
      { ...completeGoal("g-2"), baseline: null },
    ]);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reasons[0]).toMatch(/OBL-011/);
      expect(result.perGoal).toEqual([
        { goalId: "g-2", missing: ["baseline"] },
      ]);
    }
  });

  it("stacks both gate failures when both fail", () => {
    // A fresh snapshot has no signatures, no special factors → recordingGate
    // fails. Empty goals → OBL-011 also fails. Both reasons surface.
    const snap = initialArdSnapshot({
      meetingId: "m-1",
      subtype: "annual",
    });
    const result = validateForFinalization(snap, []);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reasons.length).toBe(2);
      expect(result.reasons.some((r) => r.includes("missing required participant"))).toBe(
        true,
      );
      expect(result.reasons.some((r) => r.includes("OBL-011"))).toBe(true);
    }
  });
});
