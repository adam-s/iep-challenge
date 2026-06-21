/**
 * PROOF — the Change/PR timeline surfaces EVERY workflow step as a milestone (the
 * TimelineEnvelope each plugin authors at emit time), shows the SAME family-visible set
 * to every matter member, and is FERPA-gated (a persona with no edge to the matter is
 * denied). Staff-only visibility (manifestation) is proven in consent-backend's
 * timeline.test.ts; every channel here emits family-visible envelopes.
 *
 * This drives the REAL consent + evaluation flows through the routers as the right
 * persona at each step — so the audit log (which `getMatterEvents` reads) is produced
 * exactly as in the app. Slice 1 of the cross-persona proof harness; later slices add
 * the remaining workflow types and the other surfaces (State timeline, caseload cells).
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { bootProofBackend, PERSONAS, DirectoryPredicate, type ProofBackend } from "./proofHarness.js";
import type { ConsentRouter } from "@keystone/plugin-consent-backend";
import type { EvaluationRouter } from "@keystone/plugin-evaluation-backend";
import type { MessagesRouter } from "@keystone/plugin-messages-core-backend";
import type { EligibilityRouter } from "@keystone/plugin-eligibility-backend";
import type { AmendmentRouter } from "@keystone/plugin-amendment-backend";
import type { ManifestationRouter } from "@keystone/plugin-manifestation-backend";
import type { ArdRouter } from "@keystone/plugin-iep-meeting-backend";

const M = "m-proof";

/** The family-visible milestones the driven flows put on the Change timeline. */
const EXPECTED_FAMILY_MILESTONES = [
  "Consent requested",
  "Consent granted",
  "Evaluation proposed",
  "Review of existing data started",
  "Review of existing data completed",
  "Consent to evaluate granted",
  "Evaluation report submitted",
  "Eligibility determination opened",
  "Amendment requested",
  "IEP meeting proposed",
].sort((a, b) => a.localeCompare(b));
/** Staff additionally see the staff-only channel (manifestation — discipline). */
const EXPECTED_STAFF_MILESTONES = [...EXPECTED_FAMILY_MILESTONES, "Manifestation review opened"].sort((a, b) =>
  a.localeCompare(b),
);
/** One representative milestone per REGISTERED channel — the envelope-coverage guard. */
const CHANNEL_REPRESENTATIVE: ReadonlyArray<readonly [channel: string, title: string]> = [
  ["consent", "Consent requested"],
  ["evaluation", "Evaluation proposed"],
  ["eligibility", "Eligibility determination opened"],
  ["amendment", "Amendment requested"],
  ["manifestation", "Manifestation review opened"],
  ["iep-meeting", "IEP meeting proposed"],
];

describe("Change/PR timeline — every step surfaces, same for all members, FERPA-gated", () => {
  let P: ProofBackend;

  beforeAll(async () => {
    P = await bootProofBackend();
    // Matter membership: casey case-manages, pat is the guardian, priya evaluates.
    // avery (admin) needs no edge (role bypass); morgan/fam-other get none (FERPA negatives).
    P.edge(DirectoryPredicate.CASE_MANAGES, PERSONAS.caseManager.id, M);
    P.edge(DirectoryPredicate.GUARDIAN_OF, PERSONAS.guardian.id, M);
    P.edge(DirectoryPredicate.EVALUATES, PERSONAS.evaluator.id, M);

    // ── Drive the REAL §300.300 parent-consent flow ──────────────────────────────
    const caseyConsent = P.t.client<ConsentRouter>("consent", PERSONAS.caseManager);
    const patConsent = P.t.client<ConsentRouter>("consent", PERSONAS.guardian);
    const requested = await caseyConsent.request.mutate({
      matterId: M,
      purpose: "initial_evaluation",
      summary: "Consent to evaluate Quinn in reading and math.",
    });
    await patConsent.grant.mutate({ workflowId: requested.id });

    // ── Drive the REAL evaluation/REED flow (reevaluation → REED → consent → report) ─
    const caseyEval = P.t.client<EvaluationRouter>("evaluation", PERSONAS.caseManager);
    const patEval = P.t.client<EvaluationRouter>("evaluation", PERSONAS.guardian);
    const priyaEval = P.t.client<EvaluationRouter>("evaluation", PERSONAS.evaluator);
    const proposed = await caseyEval.propose.mutate({ matterId: M, kind: "reevaluation", summary: "Triennial reevaluation." });
    await caseyEval.startReed.mutate({ workflowId: proposed.id });
    await caseyEval.completeReed.mutate({ workflowId: proposed.id, note: "More data needed." });
    await patEval.consentGranted.mutate({ workflowId: proposed.id });
    await priyaEval.submitReport.mutate({ workflowId: proposed.id, summary: "WISC-V administered." });

    // ── One representative step on every OTHER registered channel (the coverage guard) ─
    await P.t.client<EligibilityRouter>("eligibility", PERSONAS.caseManager).open.mutate({ matterId: M });
    await P.t.client<AmendmentRouter>("amendment", PERSONAS.guardian).file.mutate({
      matterId: M,
      initiator: "parent",
      summary: "Add speech minutes.",
    });
    await P.t.client<ManifestationRouter>("manifestation", PERSONAS.caseManager).trigger.mutate({
      matterId: M,
      disciplineKind: "suspension_over_10_days",
      incidentDate: "2026-06-01",
      summary: "10-day removal review.",
    });
    await P.t.client<ArdRouter>("iep-meeting", PERSONAS.caseManager).createArd.mutate({
      matterId: M,
      requiredRoles: ["parent", "lea_representative", "special_ed_teacher"],
    });
  });

  afterAll(() => P.stop());

  const milestoneTitles = async (persona: { id: string; kind: string }): Promise<string[]> => {
    const events = await P.t.client<MessagesRouter>("messages", persona).getMatterEvents.query({ matterId: M });
    return events.map((e) => e.title ?? "").sort((a, b) => a.localeCompare(b));
  };

  it("the case manager sees every workflow step as a milestone (incl. the staff-only channel)", async () => {
    expect(await milestoneTitles(PERSONAS.caseManager)).toEqual(EXPECTED_STAFF_MILESTONES);
  });

  it("the guardian sees the family-visible set — the staff-only discipline record is filtered", async () => {
    expect(await milestoneTitles(PERSONAS.guardian)).toEqual(EXPECTED_FAMILY_MILESTONES);
  });

  it("the administrator (role bypass, no edge) sees the staff set", async () => {
    expect(await milestoneTitles(PERSONAS.admin)).toEqual(EXPECTED_STAFF_MILESTONES);
  });

  it("ENVELOPE-COVERAGE GUARD: every registered channel surfaces at least one milestone", async () => {
    // A flow plugin that registers its channel but forgets the TimelineEnvelope
    // on an emit silently vanishes from the rail — this test makes that a red
    // failure for each channel's representative creation step.
    const titles = new Set(await milestoneTitles(PERSONAS.caseManager));
    for (const [channel, title] of CHANNEL_REPRESENTATIVE) {
      expect(titles.has(title), `channel "${channel}" lost its envelope (expected "${title}")`).toBe(true);
    }
  });

  it("milestones carry their associated data (the consent ask, the proposal, the REED note, the report)", async () => {
    const events = await P.t.client<MessagesRouter>("messages", PERSONAS.caseManager).getMatterEvents.query({ matterId: M });
    const detailOf = (title: string): string | undefined => events.find((e) => e.title === title)?.detail;
    expect(detailOf("Consent requested")).toBe("Consent to evaluate Quinn in reading and math.");
    expect(detailOf("Evaluation proposed")).toBe("Triennial reevaluation.");
    expect(detailOf("Review of existing data completed")).toBe("More data needed.");
    expect(detailOf("Evaluation report submitted")).toBe("WISC-V administered.");
    // Steps with no associated data carry no detail.
    expect(detailOf("Consent granted")).toBeUndefined();
    expect(detailOf("Review of existing data started")).toBeUndefined();
  });

  it("every milestone is time-ordered ascending", async () => {
    const events = await P.t.client<MessagesRouter>("messages", PERSONAS.caseManager).getMatterEvents.query({ matterId: M });
    const ats = events.map((e) => e.at);
    expect([...ats].sort((a, b) => a.localeCompare(b))).toEqual(ats);
  });

  it("FERPA: a case manager with no edge to the matter is denied", async () => {
    await expect(
      P.t.client<MessagesRouter>("messages", PERSONAS.otherStaff).getMatterEvents.query({ matterId: M }),
    ).rejects.toMatchObject({ data: { code: "FORBIDDEN" } });
  });

  it("FERPA: a guardian of another student is denied", async () => {
    await expect(
      P.t.client<MessagesRouter>("messages", PERSONAS.otherFamily).getMatterEvents.query({ matterId: M }),
    ).rejects.toMatchObject({ data: { code: "FORBIDDEN" } });
  });
});
