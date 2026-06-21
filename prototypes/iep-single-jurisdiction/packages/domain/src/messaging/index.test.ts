import { describe, expect, it } from "vitest";
import type { GraphEdge, PersonaKind } from "../rights/types";
import {
  THREAD_KINDS,
  auditAudience,
  auditAudienceForSelector,
  renderSystemMessageBody,
  resolveAudience,
  type AudienceSelector,
} from "./index";

// ---------------------------------------------------------------------------
// Test fixtures — mirrored after rights/derive.test.ts so the messaging
// resolver and the rights resolver answer against the same graph shape.
// ---------------------------------------------------------------------------

const PERSONS = {
  teacherLee: "p-lee",
  teacherKim: "p-kim",
  caseManagerPatel: "p-patel",
  caseManagerOther: "p-other-cm",
  specialistRivera: "p-rivera",
  parentA: "p-parentA",
  parentB: "p-parentB",
  admin1: "p-admin1",
  admin2: "p-admin2",
};

const STUDENTS = {
  adam: "s-adam",
  bella: "s-bella",
};

const SECTIONS = {
  ela3a: "sec-ela3a",
  mth3a: "sec-mth3a",
};

const IEPV = {
  adamV1: "iv-adam-v1",
  bellaV1: "iv-bella-v1",
};

const SUPPORTS = {
  adamExtTime: "sup-adam-extTime",
};

const SERVICES = {
  bellaSlp: "svc-bella-slp",
};

function edge(
  predicate: GraphEdge["predicate"],
  subjectKind: GraphEdge["subjectKind"],
  subjectId: string,
  objectKind: GraphEdge["objectKind"],
  objectId: string,
  extra: Partial<GraphEdge> = {},
): GraphEdge {
  return {
    id: `${predicate}:${subjectId}->${objectId}`,
    predicate,
    subjectKind,
    subjectId,
    objectKind,
    objectId,
    derived: false,
    sourceBasis: "manual",
    ...extra,
  };
}

const EDGES: GraphEdge[] = [
  edge("TEACHES", "person", PERSONS.teacherLee, "section", SECTIONS.ela3a),
  edge("TEACHES", "person", PERSONS.teacherKim, "section", SECTIONS.mth3a),
  edge("ENROLLED_IN", "student", STUDENTS.adam, "section", SECTIONS.ela3a),
  edge("ENROLLED_IN", "student", STUDENTS.bella, "section", SECTIONS.mth3a),

  edge("CASE_MANAGES", "person", PERSONS.caseManagerPatel, "student", STUDENTS.adam),
  edge("CASE_MANAGES", "person", PERSONS.caseManagerPatel, "student", STUDENTS.bella),

  edge("PROVIDES_SERVICE_TO", "person", PERSONS.specialistRivera, "student", STUDENTS.bella),

  edge("HAS_ACTIVE_IEP", "student", STUDENTS.adam, "iep_version", IEPV.adamV1),
  edge("HAS_ACTIVE_IEP", "student", STUDENTS.bella, "iep_version", IEPV.bellaV1),

  edge("CONTAINS", "iep_version", IEPV.adamV1, "support", SUPPORTS.adamExtTime),
  edge("CONTAINS", "iep_version", IEPV.bellaV1, "service_plan", SERVICES.bellaSlp),

  edge("RESPONSIBLE_FOR", "person", PERSONS.teacherLee, "support", SUPPORTS.adamExtTime),
  edge("RESPONSIBLE_FOR", "person", PERSONS.specialistRivera, "service_plan", SERVICES.bellaSlp),

  edge("GUARDIAN_OF", "person", PERSONS.parentA, "student", STUDENTS.adam),
  edge("GUARDIAN_OF", "person", PERSONS.parentB, "student", STUDENTS.bella),
];

const PERSONAS_BY_KIND = new Map<PersonaKind, ReadonlySet<string>>([
  ["administrator", new Set([PERSONS.admin1, PERSONS.admin2])],
  ["teacher", new Set([PERSONS.teacherLee, PERSONS.teacherKim])],
  ["case_manager", new Set([PERSONS.caseManagerPatel, PERSONS.caseManagerOther])],
  ["specialist", new Set([PERSONS.specialistRivera])],
  ["guardian", new Set([PERSONS.parentA, PERSONS.parentB])],
  ["auditor", new Set()],
]);

// ---------------------------------------------------------------------------
// THREAD_KINDS sanity — every selector kind appears, no extras.
// ---------------------------------------------------------------------------

describe("THREAD_KINDS", () => {
  it("contains the Phase 1 inventory", () => {
    expect(THREAD_KINDS).toContain("parent_cm_1to1");
    expect(THREAD_KINDS).toContain("plan_team");
    expect(THREAD_KINDS).toContain("district_announcement");
  });

  it("has unique entries", () => {
    const set = new Set(THREAD_KINDS);
    expect(set.size).toBe(THREAD_KINDS.length);
  });
});

// ---------------------------------------------------------------------------
// parent_cm_1to1 — the smallest shippable slice.
// ---------------------------------------------------------------------------

describe("resolveAudience: parent_cm_1to1", () => {
  it("includes the case manager and every guardian of the student", () => {
    const audience = resolveAudience(
      { kind: "parent_cm_1to1", studentId: STUDENTS.adam },
      EDGES,
    );
    expect(audience.has(PERSONS.parentA)).toBe(true);
    expect(audience.has(PERSONS.caseManagerPatel)).toBe(true);
  });

  it("does NOT include unrelated personas (teachers, specialists, other guardians, admins)", () => {
    const audience = resolveAudience(
      { kind: "parent_cm_1to1", studentId: STUDENTS.adam },
      EDGES,
    );
    expect(audience.has(PERSONS.teacherLee)).toBe(false);
    expect(audience.has(PERSONS.specialistRivera)).toBe(false);
    expect(audience.has(PERSONS.parentB)).toBe(false);
    expect(audience.has(PERSONS.admin1)).toBe(false);
  });

  it("fans out to a second guardian when one appears", () => {
    const extraGuardian = "p-parentA2";
    const widened = [
      ...EDGES,
      edge("GUARDIAN_OF", "person", extraGuardian, "student", STUDENTS.adam),
    ];
    const audience = resolveAudience(
      { kind: "parent_cm_1to1", studentId: STUDENTS.adam },
      widened,
    );
    expect(audience.has(PERSONS.parentA)).toBe(true);
    expect(audience.has(extraGuardian)).toBe(true);
  });

  it("returns an empty set when no GUARDIAN_OF or CASE_MANAGES edges exist for the student", () => {
    const audience = resolveAudience(
      { kind: "parent_cm_1to1", studentId: "s-unknown" },
      EDGES,
    );
    expect(audience.size).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// plan_team — every active rights-graph member for the IEP version.
// ---------------------------------------------------------------------------

describe("resolveAudience: plan_team", () => {
  it("includes guardian, case manager, teacher (via ENROLLED_IN→section), specialist (via RESPONSIBLE_FOR on CONTAINS)", () => {
    // Adam's plan: parentA (guardian) + caseManagerPatel + teacherLee
    // (ELA section that Adam enrolls in) + teacherLee again (RESPONSIBLE_FOR
    // the extended-time support contained by adamV1).
    const audience = resolveAudience(
      { kind: "plan_team", iepVersionId: IEPV.adamV1 },
      EDGES,
    );
    expect(audience.has(PERSONS.parentA)).toBe(true);
    expect(audience.has(PERSONS.caseManagerPatel)).toBe(true);
    expect(audience.has(PERSONS.teacherLee)).toBe(true);
  });

  it("Bella's plan picks up the specialist via PROVIDES_SERVICE_TO AND via RESPONSIBLE_FOR on the contained service_plan", () => {
    const audience = resolveAudience(
      { kind: "plan_team", iepVersionId: IEPV.bellaV1 },
      EDGES,
    );
    expect(audience.has(PERSONS.parentB)).toBe(true);
    expect(audience.has(PERSONS.specialistRivera)).toBe(true);
    expect(audience.has(PERSONS.teacherKim)).toBe(true);
    // Adam's parent / Adam's specialist should NOT be in Bella's team.
    expect(audience.has(PERSONS.parentA)).toBe(false);
  });

  it("uses supplementary studentByIepVersion when HAS_ACTIVE_IEP is absent", () => {
    // Simulate the iep_version row existing without the HAS_ACTIVE_IEP
    // edge yet (mid-activation state). The supplementary map bridges.
    const noActiveEdge = EDGES.filter(
      (e) =>
        !(e.predicate === "HAS_ACTIVE_IEP" && e.objectId === IEPV.adamV1),
    );
    const supplementary = {
      studentByIepVersion: new Map([[IEPV.adamV1, STUDENTS.adam]]),
    };
    const audience = resolveAudience(
      { kind: "plan_team", iepVersionId: IEPV.adamV1 },
      noActiveEdge,
      supplementary,
    );
    expect(audience.has(PERSONS.parentA)).toBe(true);
    expect(audience.has(PERSONS.caseManagerPatel)).toBe(true);
  });

  it("returns empty when neither HAS_ACTIVE_IEP nor supplementary resolve the student", () => {
    const noActiveEdge = EDGES.filter((e) => e.predicate !== "HAS_ACTIVE_IEP");
    const audience = resolveAudience(
      { kind: "plan_team", iepVersionId: "iv-orphan" },
      noActiveEdge,
    );
    expect(audience.size).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// district_announcement — role_global resolution from supplementary.
// ---------------------------------------------------------------------------

describe("resolveAudience: district_announcement", () => {
  it("fans out to every person holding any listed persona kind", () => {
    const audience = resolveAudience(
      {
        kind: "district_announcement",
        audienceKinds: ["administrator", "case_manager", "teacher"],
      },
      EDGES,
      { personasByKind: PERSONAS_BY_KIND },
    );
    // Administrators
    expect(audience.has(PERSONS.admin1)).toBe(true);
    expect(audience.has(PERSONS.admin2)).toBe(true);
    // Case managers (both)
    expect(audience.has(PERSONS.caseManagerPatel)).toBe(true);
    expect(audience.has(PERSONS.caseManagerOther)).toBe(true);
    // Teachers
    expect(audience.has(PERSONS.teacherLee)).toBe(true);
    expect(audience.has(PERSONS.teacherKim)).toBe(true);
    // Guardians not in the list — excluded.
    expect(audience.has(PERSONS.parentA)).toBe(false);
    expect(audience.has(PERSONS.parentB)).toBe(false);
  });

  it("returns empty when the personasByKind map is absent (defensive — no silent fallback)", () => {
    const audience = resolveAudience(
      { kind: "district_announcement", audienceKinds: ["administrator"] },
      EDGES,
      {},
    );
    expect(audience.size).toBe(0);
  });

  it("returns the union (not intersection) of listed kinds", () => {
    const audience = resolveAudience(
      { kind: "district_announcement", audienceKinds: ["specialist", "auditor"] },
      EDGES,
      { personasByKind: PERSONAS_BY_KIND },
    );
    expect(audience.has(PERSONS.specialistRivera)).toBe(true);
    // Auditor set is empty in fixture; specialist still present.
    expect(audience.size).toBe(1);
  });
});

// ---------------------------------------------------------------------------
// auditAudience — set-difference for grant/revoke fanout.
// ---------------------------------------------------------------------------

describe("auditAudience", () => {
  it("computes added + removed as set differences", () => {
    const before = new Set(["a", "b", "c"]);
    const after = new Set(["b", "c", "d"]);
    const diff = auditAudience(before, after);
    expect([...diff.added]).toEqual(["d"]);
    expect([...diff.removed]).toEqual(["a"]);
  });

  it("returns empty diffs when before === after", () => {
    const set = new Set(["a", "b"]);
    const diff = auditAudience(set, set);
    expect(diff.added.size).toBe(0);
    expect(diff.removed.size).toBe(0);
  });
});

describe("auditAudienceForSelector", () => {
  it("detects a new case manager joining the parent_cm_1to1 audience", () => {
    const afterEdges = [
      ...EDGES,
      edge("CASE_MANAGES", "person", PERSONS.caseManagerOther, "student", STUDENTS.adam),
    ];
    const diff = auditAudienceForSelector(
      { kind: "parent_cm_1to1", studentId: STUDENTS.adam },
      EDGES,
      afterEdges,
    );
    expect(diff.added.has(PERSONS.caseManagerOther)).toBe(true);
    expect(diff.removed.size).toBe(0);
  });

  it("detects a case manager leaving the parent_cm_1to1 audience", () => {
    const afterEdges = EDGES.filter(
      (e) =>
        !(
          e.predicate === "CASE_MANAGES" &&
          e.subjectId === PERSONS.caseManagerPatel &&
          e.objectId === STUDENTS.adam
        ),
    );
    const diff = auditAudienceForSelector(
      { kind: "parent_cm_1to1", studentId: STUDENTS.adam },
      EDGES,
      afterEdges,
    );
    expect(diff.removed.has(PERSONS.caseManagerPatel)).toBe(true);
    expect(diff.added.size).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// system messages — audience-branched renderer.
//
// Every shipped kind renders two voices: family (plain language, no
// acronyms, addressed to "you") and staff (concise, sanctioned acronyms
// ride free). The family-side regex below pins the Tier-3 leakage rule
// for the family voice; staff bodies have no acronym constraint.
// ---------------------------------------------------------------------------

// The acronym regex mirrors STAFF_ACRONYM_PATTERN in system-messages.ts.
// Listed here so the test fails loudly if the renderer ever quietly
// drifts a new acronym into a family body.
const FAMILY_FORBIDDEN_ACRONYMS = /\b(PWN|ARD|FAPE|IDEA|LEA|FBA|BIP|REED|MDR|IEP|IAES)\b/;

// Every payload variant the renderer is currently expected to handle.
// Listed once so each "non-empty body in both voices" + "no acronyms in
// family body" guard runs against the entire shipped surface.
const SHIPPED_PAYLOADS: Array<{
  name: string;
  payload: Parameters<typeof renderSystemMessageBody>[0];
}> = [
  {
    name: "pwn_delivered",
    payload: {
      kind: "pwn_delivered",
      pwnId: "pwn-1",
      trigger: "propose_change",
      scope: "placement",
      deliveredAt: "2026-05-17T12:00:00Z",
    },
  },
  {
    name: "pwn_acknowledged",
    payload: {
      kind: "pwn_acknowledged",
      pwnId: "pwn-1",
      acknowledgedAt: "2026-05-17T12:00:00Z",
      personDisplayName: "Ms. Sohn",
    },
  },
  {
    name: "pwn_aged_out",
    payload: { kind: "pwn_aged_out", pwnId: "pwn-1", daysOutstanding: 10 },
  },
  {
    name: "consent_received",
    payload: {
      kind: "consent_received",
      consentRecordId: "c-1",
      consentTypeLabel: "Permission to evaluate",
    },
  },
  {
    name: "consent_refused",
    payload: {
      kind: "consent_refused",
      consentRecordId: "c-2",
      consentTypeLabel: "Permission to evaluate",
    },
  },
  {
    name: "consent_requested",
    payload: {
      kind: "consent_requested",
      consentRecordId: "c-3",
      consentTypeLabel: "Permission to evaluate",
    },
  },
  {
    name: "consent_revoked",
    payload: {
      kind: "consent_revoked",
      consentRecordId: "c-4",
      consentTypeLabel: "Permission to evaluate",
    },
  },
  {
    name: "meeting_scheduled",
    payload: {
      kind: "meeting_scheduled",
      meetingId: "m-1",
      meetingKind: "annual_review",
      date: "2026-06-01T15:00:00Z",
    },
  },
  {
    name: "meeting_consensus",
    payload: { kind: "meeting_consensus", meetingId: "m-1" },
  },
  {
    name: "manifestation_signed",
    payload: {
      kind: "manifestation_signed",
      incidentId: "i-1",
      outcome: "not a manifestation",
      fbaPlanned: true,
    },
  },
];

describe("renderSystemMessageBody", () => {
  // The pwn_delivered family voice is the canonical "what the parent
  // sees" case the messaging foundation was lifted to fix; pin its
  // contract independently so a renderer drift surfaces here first.
  it("renders pwn_delivered family voice as a plain-language line with verb + scope and no staff jargon", () => {
    const body = renderSystemMessageBody(
      {
        kind: "pwn_delivered",
        pwnId: "pwn-1",
        trigger: "propose_change",
        scope: "placement",
        deliveredAt: "2026-05-17T12:00:00Z",
      },
      { audience: "family" },
    );
    expect(body.toLowerCase()).toContain("a letter about the plan");
    expect(body.toLowerCase()).toContain("propose a change");
    expect(body.toLowerCase()).toContain("placement");
    expect(body).not.toContain("Prior Written Notice");
    expect(body).not.toContain("PWN");
    // Tier-2 leakage check: no §-cite in the family-visible body.
    expect(body).not.toMatch(/§/);
    expect(body).not.toMatch(/300\.503/);
  });

  it("renders pwn_delivered staff voice with PWN acronym and no parent-address phrasing", () => {
    const body = renderSystemMessageBody(
      {
        kind: "pwn_delivered",
        pwnId: "pwn-1",
        trigger: "propose_change",
        scope: "placement",
        deliveredAt: "2026-05-17T12:00:00Z",
      },
      { audience: "staff" },
    );
    expect(body).toContain("PWN");
    expect(body.toLowerCase()).toContain("delivered");
    // Staff body does NOT address the family directly.
    expect(body).not.toContain("you");
  });

  it.each(SHIPPED_PAYLOADS)(
    "$name family voice is non-empty and free of staff acronyms",
    ({ payload }) => {
      const body = renderSystemMessageBody(payload, { audience: "family" });
      expect(body.length).toBeGreaterThan(0);
      expect(body).not.toMatch(FAMILY_FORBIDDEN_ACRONYMS);
      // Family voice never carries the §-cite (Tier-2 leakage rule).
      expect(body).not.toMatch(/§/);
    },
  );

  it.each(SHIPPED_PAYLOADS)(
    "$name staff voice is non-empty",
    ({ payload }) => {
      const body = renderSystemMessageBody(payload, { audience: "staff" });
      expect(body.length).toBeGreaterThan(0);
    },
  );

  // Throws for kinds the renderer has not yet implemented — keeps a
  // misroute from silently writing a stub string into a real thread.
  it("throws for kinds without a renderer in either voice", () => {
    expect(() =>
      renderSystemMessageBody(
        { kind: "evaluation_opened", evaluationId: "e-1", evaluationKind: "initial" },
        { audience: "family" },
      ),
    ).toThrow(/not yet implemented/);
    expect(() =>
      renderSystemMessageBody(
        { kind: "evaluation_opened", evaluationId: "e-1", evaluationKind: "initial" },
        { audience: "staff" },
      ),
    ).toThrow(/not yet implemented/);
  });
});

// ---------------------------------------------------------------------------
// AudienceSelector typing — the discriminated-union exhaustiveness is
// load-bearing; this test pins the shapes Phase 1 cares about.
// ---------------------------------------------------------------------------

describe("AudienceSelector shapes", () => {
  it("accepts the Phase 1 variants", () => {
    const p1: AudienceSelector = { kind: "parent_cm_1to1", studentId: STUDENTS.adam };
    const p2: AudienceSelector = { kind: "plan_team", iepVersionId: IEPV.adamV1 };
    const p3: AudienceSelector = {
      kind: "district_announcement",
      audienceKinds: ["administrator"],
    };
    expect(p1.kind).toBe("parent_cm_1to1");
    expect(p2.kind).toBe("plan_team");
    expect(p3.kind).toBe("district_announcement");
  });
});
