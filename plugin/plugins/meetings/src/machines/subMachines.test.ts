import { describe, expect, it } from "vitest";
import { createActor } from "xstate";
import { pwnFlowMachine } from "./pwnFlow.js";
import { consentFlowMachine } from "./consentFlow.js";
import { safeguardsFlowMachine } from "./safeguardsFlow.js";
import { signatureCeremonyMachine } from "./signatureCeremony.js";
import { evaluationFlowMachine } from "./evaluationFlow.js";
import { eligibilityFlowMachine } from "./eligibilityFlow.js";
import { manifestationFlowMachine } from "./manifestationFlow.js";
import { reEvalFlowMachine } from "./reEvalFlow.js";

describe("pwnFlowMachine", () => {
  it("starts in draft and refuses send when required fields are missing", () => {
    const actor = createActor(pwnFlowMachine, {
      input: { requiredFields: ["nature", "rationale"] },
    }).start();
    expect(actor.getSnapshot().value).toBe("draft");
    actor.send({ type: "send", at: "t1", personId: "cm1" });
    expect(actor.getSnapshot().value).toBe("draft");
  });

  it("save_fields populates fields; send transitions once complete", () => {
    const actor = createActor(pwnFlowMachine, {
      input: { requiredFields: ["nature", "rationale"] },
    }).start();
    actor.send({
      type: "save_fields",
      at: "t1",
      personId: "cm1",
      fields: { nature: "evaluation", rationale: "FIE completed" },
    });
    expect(actor.getSnapshot().context.draftedAt).toBe("t1");
    actor.send({ type: "send", at: "t2", personId: "cm1" });
    expect(actor.getSnapshot().value).toBe("sent");
    expect(actor.getSnapshot().context.sentAt).toBe("t2");
  });

  it("sent → acknowledged via acknowledge", () => {
    const actor = createActor(pwnFlowMachine, {
      input: { requiredFields: [] },
    }).start();
    actor.send({ type: "send", at: "t1", personId: "cm1" });
    actor.send({ type: "acknowledge", at: "t2", personId: "p1" });
    expect(actor.getSnapshot().value).toBe("acknowledged");
    expect(actor.getSnapshot().context.acknowledgedBy).toBe("p1");
  });
});

describe("consentFlowMachine", () => {
  it("pending → granted via grant", () => {
    const actor = createActor(consentFlowMachine, { input: {} }).start();
    expect(actor.getSnapshot().value).toBe("pending");
    actor.send({ type: "grant", at: "t1", personId: "p1" });
    expect(actor.getSnapshot().value).toBe("granted");
    expect(actor.getSnapshot().context.decidedBy).toBe("p1");
  });

  it("pending → denied is final", () => {
    const actor = createActor(consentFlowMachine, { input: {} }).start();
    actor.send({ type: "deny", at: "t1", personId: "p1", notes: "no" });
    expect(actor.getSnapshot().value).toBe("denied");
    expect(actor.getSnapshot().status).toBe("done");
  });

  it("granted → revoked → granted (re-grant clears revocation)", () => {
    const actor = createActor(consentFlowMachine, { input: {} }).start();
    actor.send({ type: "grant", at: "t1", personId: "p1" });
    actor.send({ type: "revoke", at: "t2", personId: "p1", reason: "x" });
    expect(actor.getSnapshot().value).toBe("revoked");
    expect(actor.getSnapshot().context.revokedAt).toBe("t2");
    actor.send({ type: "grant", at: "t3", personId: "p1" });
    expect(actor.getSnapshot().value).toBe("granted");
    expect(actor.getSnapshot().context.revokedAt).toBeUndefined();
  });

  // Q3 mutation coverage: each "cannot" guard catches the regression
  // where a transition is loosened to fire from the wrong state.
  it("cannot revoke from pending (must grant first)", () => {
    const actor = createActor(consentFlowMachine, { input: {} }).start();
    actor.send({ type: "revoke", at: "t1", personId: "p1", reason: "x" });
    expect(actor.getSnapshot().value).toBe("pending");
    expect(actor.getSnapshot().context.revokedAt).toBeUndefined();
  });

  it("cannot grant or deny again from granted (only revoke is allowed)", () => {
    const actor = createActor(consentFlowMachine, { input: {} }).start();
    actor.send({ type: "grant", at: "t1", personId: "p1" });
    expect(actor.getSnapshot().value).toBe("granted");
    actor.send({ type: "deny", at: "t2", personId: "p1" });
    expect(actor.getSnapshot().value).toBe("granted");
    // Re-sending grant is a no-op from granted — already granted.
    const decidedAt = actor.getSnapshot().context.decidedAt;
    actor.send({ type: "grant", at: "t3", personId: "p1" });
    expect(actor.getSnapshot().value).toBe("granted");
    expect(actor.getSnapshot().context.decidedAt).toBe(decidedAt);
  });

  it("denied is terminal — no further transitions accepted", () => {
    const actor = createActor(consentFlowMachine, { input: {} }).start();
    actor.send({ type: "deny", at: "t1", personId: "p1" });
    expect(actor.getSnapshot().value).toBe("denied");
    actor.send({ type: "grant", at: "t2", personId: "p1" });
    expect(actor.getSnapshot().value).toBe("denied");
    actor.send({ type: "revoke", at: "t3", personId: "p1", reason: "x" });
    expect(actor.getSnapshot().value).toBe("denied");
  });
});

describe("safeguardsFlowMachine", () => {
  it("presented → acknowledged is final and stamps actor + time", () => {
    const actor = createActor(safeguardsFlowMachine, { input: {} }).start();
    expect(actor.getSnapshot().value).toBe("presented");
    actor.send({ type: "acknowledge", at: "t1", personId: "p1" });
    expect(actor.getSnapshot().value).toBe("acknowledged");
    expect(actor.getSnapshot().status).toBe("done");
    expect(actor.getSnapshot().context.acknowledgedAt).toBe("t1");
    expect(actor.getSnapshot().context.acknowledgedBy).toBe("p1");
  });
});

describe("signatureCeremonyMachine", () => {
  it("starts in collecting with awaiting status for every required role", () => {
    const actor = createActor(signatureCeremonyMachine, {
      input: { requiredRoles: ["parent", "lea_representative"] },
    }).start();
    expect(actor.getSnapshot().value).toBe("collecting");
    expect(actor.getSnapshot().context.roleStatus.parent?.kind).toBe(
      "awaiting",
    );
  });

  it("transitions to complete when every required role is signed", () => {
    const actor = createActor(signatureCeremonyMachine, {
      input: { requiredRoles: ["parent", "lea_representative"] },
    }).start();
    actor.send({
      type: "sign",
      role: "parent",
      personId: "p1",
      at: "t1",
      agreement: "agree",
    });
    expect(actor.getSnapshot().value).toBe("collecting");
    actor.send({
      type: "sign",
      role: "lea_representative",
      personId: "a1",
      at: "t2",
      agreement: "agree",
    });
    expect(actor.getSnapshot().value).toBe("complete");
    expect(actor.getSnapshot().status).toBe("done");
  });

  it("excuse counts toward completion when inputOnFile is true", () => {
    const actor = createActor(signatureCeremonyMachine, {
      input: { requiredRoles: ["parent"] },
    }).start();
    actor.send({
      type: "excuse",
      role: "parent",
      personId: "p1",
      at: "t1",
      inputOnFile: true,
    });
    expect(actor.getSnapshot().value).toBe("complete");
    const status = actor.getSnapshot().context.roleStatus.parent;
    expect(status?.kind).toBe("excused");
    if (status?.kind === "excused") {
      expect(status.inputOnFile).toBe(true);
    }
  });

  it("sign/excuse for a non-required role is rejected by the guard", () => {
    const actor = createActor(signatureCeremonyMachine, {
      input: { requiredRoles: ["parent"] },
    }).start();
    actor.send({
      type: "sign",
      role: "gen_ed_teacher",
      personId: "t1",
      at: "t1",
      agreement: "agree",
    });
    // Non-required role doesn't appear in roleStatus and the machine
    // stays in collecting.
    expect(actor.getSnapshot().value).toBe("collecting");
    expect(
      actor.getSnapshot().context.roleStatus.gen_ed_teacher,
    ).toBeUndefined();
  });

  it("does not complete with empty requiredRoles list (avoids accidental finalization)", () => {
    const actor = createActor(signatureCeremonyMachine, {
      input: { requiredRoles: [] },
    }).start();
    // allRolesComplete requires requiredRoles.length > 0; an empty list
    // would otherwise vacuously match and instantly finalize.
    expect(actor.getSnapshot().value).toBe("collecting");
  });
});

describe("evaluationFlowMachine (G1)", () => {
  it("walks the happy path: requested → consent_pending → granted → in_progress → complete → eligibility_pending", () => {
    const actor = createActor(evaluationFlowMachine, {
      input: { requestedAt: "t0", requestedBy: "cm1" },
    }).start();
    expect(actor.getSnapshot().value).toBe("requested");

    actor.send({ type: "send_consent", at: "t1", personId: "cm1" });
    expect(actor.getSnapshot().value).toBe("consent_pending");
    expect(actor.getSnapshot().context.consentSentAt).toBe("t1");

    actor.send({ type: "grant", at: "t2", personId: "fam1" });
    expect(actor.getSnapshot().value).toBe("consent_granted");
    expect(actor.getSnapshot().context.consentDecidedAt).toBe("t2");
    expect(actor.getSnapshot().context.consentDecidedBy).toBe("fam1");

    actor.send({ type: "begin", at: "t3", personId: "eva1" });
    expect(actor.getSnapshot().value).toBe("in_progress");
    expect(actor.getSnapshot().context.inProgressAt).toBe("t3");

    actor.send({
      type: "complete",
      at: "t4",
      personId: "eva1",
      reportRef: "report_abc",
    });
    expect(actor.getSnapshot().value).toBe("complete");
    expect(actor.getSnapshot().context.completedAt).toBe("t4");
    expect(actor.getSnapshot().context.reportRef).toBe("report_abc");

    actor.send({ type: "handoff_to_eligibility", at: "t5", personId: "cm1" });
    expect(actor.getSnapshot().value).toBe("eligibility_pending");
  });

  it("deny terminates the machine at consent_denied (final)", () => {
    const actor = createActor(evaluationFlowMachine, {
      input: { requestedAt: "t0" },
    }).start();
    actor.send({ type: "send_consent", at: "t1", personId: "cm1" });
    actor.send({
      type: "deny",
      at: "t2",
      personId: "fam1",
      notes: "Family prefers to defer.",
    });
    expect(actor.getSnapshot().value).toBe("consent_denied");
    expect(actor.getSnapshot().context.consentNotes).toBe(
      "Family prefers to defer.",
    );
    // Final state — further events are ignored.
    actor.send({ type: "begin", at: "t3", personId: "eva1" });
    expect(actor.getSnapshot().value).toBe("consent_denied");
  });

  it("rejects out-of-order transitions (cannot begin without consent_granted)", () => {
    const actor = createActor(evaluationFlowMachine, {
      input: {},
    }).start();
    // Try to begin from requested — should be ignored, state stays.
    actor.send({ type: "begin", at: "t1", personId: "eva1" });
    expect(actor.getSnapshot().value).toBe("requested");
    expect(actor.getSnapshot().context.inProgressAt).toBeUndefined();
  });

  it("complete cannot be reached without begin", () => {
    const actor = createActor(evaluationFlowMachine, {
      input: {},
    }).start();
    actor.send({ type: "send_consent", at: "t1", personId: "cm1" });
    actor.send({ type: "grant", at: "t2", personId: "fam1" });
    // Skip begin — try complete directly.
    actor.send({ type: "complete", at: "t3", personId: "eva1" });
    expect(actor.getSnapshot().value).toBe("consent_granted");
    expect(actor.getSnapshot().context.completedAt).toBeUndefined();
  });
});

describe("eligibilityFlowMachine (G2)", () => {
  it("find_eligible → eligible → start_initial_iep → initial_iep_required", () => {
    const actor = createActor(eligibilityFlowMachine, { input: {} }).start();
    expect(actor.getSnapshot().value).toBe("pending");

    actor.send({
      type: "find_eligible",
      at: "t1",
      personId: "cm1",
      qualifyingCategories: ["specific_learning_disability"],
      determinationNotes: "Reading discrepancy + cognitive testing supports SLD.",
    });
    expect(actor.getSnapshot().value).toBe("eligible");
    expect(actor.getSnapshot().context.qualifyingCategories).toEqual([
      "specific_learning_disability",
    ]);

    actor.send({ type: "start_initial_iep", at: "t2", personId: "cm1" });
    expect(actor.getSnapshot().value).toBe("initial_iep_required");
    expect(actor.getSnapshot().context.initialIepStartedAt).toBe("t2");
  });

  it("find_not terminates at not_eligible (final)", () => {
    const actor = createActor(eligibilityFlowMachine, { input: {} }).start();
    actor.send({
      type: "find_not",
      at: "t1",
      personId: "cm1",
      determinationNotes:
        "Assessments do not support qualification under any IDEA category.",
    });
    expect(actor.getSnapshot().value).toBe("not_eligible");
    // Further events ignored.
    actor.send({ type: "start_initial_iep", at: "t2", personId: "cm1" });
    expect(actor.getSnapshot().value).toBe("not_eligible");
  });

  it("rejects start_initial_iep from pending (no eligibility decision yet)", () => {
    const actor = createActor(eligibilityFlowMachine, { input: {} }).start();
    actor.send({ type: "start_initial_iep", at: "t1", personId: "cm1" });
    expect(actor.getSnapshot().value).toBe("pending");
    expect(actor.getSnapshot().context.initialIepStartedAt).toBeUndefined();
  });
});

describe("manifestationFlowMachine (G3)", () => {
  it("owed → convene → find_manifestation (final)", () => {
    const actor = createActor(manifestationFlowMachine, {
      input: { removalTriggeredAt: "t0" },
    }).start();
    expect(actor.getSnapshot().value).toBe("owed");

    actor.send({ type: "convene", at: "t1", personId: "cm1" });
    expect(actor.getSnapshot().value).toBe("convened");
    expect(actor.getSnapshot().context.convenedAt).toBe("t1");

    actor.send({
      type: "find_manifestation",
      at: "t2",
      personId: "cm1",
      determinationNotes:
        "Behavior was a direct manifestation of the disability per §300.530(e).",
    });
    expect(actor.getSnapshot().value).toBe("manifestation");
    expect(actor.getSnapshot().context.determinationNotes).toContain(
      "manifestation",
    );
  });

  it("owed → convene → find_no_manifestation (final)", () => {
    const actor = createActor(manifestationFlowMachine, {
      input: {},
    }).start();
    actor.send({ type: "convene", at: "t1", personId: "cm1" });
    actor.send({
      type: "find_no_manifestation",
      at: "t2",
      personId: "cm1",
    });
    expect(actor.getSnapshot().value).toBe("no_manifestation");
  });

  it("cannot decide without convening (skip-convene rejected)", () => {
    const actor = createActor(manifestationFlowMachine, {
      input: {},
    }).start();
    actor.send({
      type: "find_manifestation",
      at: "t1",
      personId: "cm1",
    });
    expect(actor.getSnapshot().value).toBe("owed");
    expect(actor.getSnapshot().context.decidedAt).toBeUndefined();
  });
});

describe("reEvalFlowMachine (G4)", () => {
  it("walks the testing path: not_due → due → consent → in_progress → eligibility_re_pending", () => {
    const actor = createActor(reEvalFlowMachine, { input: {} }).start();
    expect(actor.getSnapshot().value).toBe("not_due");

    actor.send({ type: "mark_due", at: "t1", personId: "cm1" });
    expect(actor.getSnapshot().value).toBe("due");
    expect(actor.getSnapshot().context.dueAt).toBe("t1");

    actor.send({ type: "send_consent", at: "t2", personId: "cm1" });
    expect(actor.getSnapshot().value).toBe("consent_pending");

    actor.send({ type: "grant", at: "t3", personId: "fam1" });
    expect(actor.getSnapshot().value).toBe("consent_granted");

    actor.send({ type: "begin", at: "t4", personId: "eva1" });
    expect(actor.getSnapshot().value).toBe("in_progress");

    actor.send({
      type: "complete",
      at: "t5",
      personId: "eva1",
      reportRef: "re_eval_report_2026",
    });
    expect(actor.getSnapshot().value).toBe("complete");
    expect(actor.getSnapshot().context.reportRef).toBe("re_eval_report_2026");

    actor.send({ type: "handoff_to_eligibility", at: "t6", personId: "cm1" });
    expect(actor.getSnapshot().value).toBe("eligibility_re_pending");
  });

  it("waiver path: not_due → due → waived (final, no testing)", () => {
    const actor = createActor(reEvalFlowMachine, { input: {} }).start();
    actor.send({ type: "mark_due", at: "t1", personId: "cm1" });
    actor.send({
      type: "waive_with_team_agreement",
      at: "t2",
      personId: "cm1",
    });
    expect(actor.getSnapshot().value).toBe("waived");
    expect(actor.getSnapshot().context.waivedAt).toBe("t2");
    expect(actor.getSnapshot().context.waivedBy).toBe("cm1");
  });

  it("deny path: not_due → due → consent → denied (final)", () => {
    const actor = createActor(reEvalFlowMachine, { input: {} }).start();
    actor.send({ type: "mark_due", at: "t1", personId: "cm1" });
    actor.send({ type: "send_consent", at: "t2", personId: "cm1" });
    actor.send({
      type: "deny",
      at: "t3",
      personId: "fam1",
      notes: "Family revoked.",
    });
    expect(actor.getSnapshot().value).toBe("consent_denied");
    expect(actor.getSnapshot().context.consentNotes).toBe("Family revoked.");
  });

  it("cannot send_consent from not_due (must mark_due first)", () => {
    const actor = createActor(reEvalFlowMachine, { input: {} }).start();
    actor.send({ type: "send_consent", at: "t1", personId: "cm1" });
    expect(actor.getSnapshot().value).toBe("not_due");
    expect(actor.getSnapshot().context.consentSentAt).toBeUndefined();
  });
});
