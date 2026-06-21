// The demo backbone: one student, the whole IDEA lifecycle, driven by
// switching personas at each step — case manager → parent → evaluator
// → back to case manager → the signing team. This is the path a live
// demo walks: start in a role, act, switch to whoever must act next,
// until the IEP is `active` and only teacher implementation remains.
//
// The cross-machine HAND-OFFS are the point — they're what no
// per-machine test covers:
//   evaluation.report_ready → handOffToEligibility SPAWNS eligibility
//   eligibility.eligible    → IEP drafted + ARD opened
//   ARD.signAgreement       → iep.openSigning provisions signatures
//   last iep.signAsRole      → ARD auto-finalizes to active
//
// Plus the decision-branch tests below assert every fork lands in a
// valid terminal/next state (no dead-ends): consent refused, not
// eligible, REED-no-more-data, disagreement recess.

import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { beforeEach, describe, expect, it } from "vitest";
import type { AccessPrincipal } from "@plugin/core";
import { createTestHost, type HostInstance } from "@plugin/runtime";
import { documentApiRef, type DocumentApi } from "@plugin/document";
import { workflowApiRef, type WorkflowApi } from "@plugin/workflow";
import breadcrumbPlugin from "@plugin/plugin-breadcrumb";
import directoryPlugin from "@plugin/plugin-directory";
import documentPlugin from "@plugin/plugin-document";
import eligibilityPlugin from "@plugin/plugin-eligibility";
import evaluationPlugin from "@plugin/plugin-evaluation";
import iepPlugin from "@plugin/plugin-iep";
import iepMeetingPlugin from "@plugin/plugin-iep-meeting";
import matterPlugin from "@plugin/plugin-matter";
import messagesPlugin from "@plugin/plugin-messages";
import pwnPlugin from "@plugin/plugin-pwn";
import workflowPlugin from "@plugin/plugin-workflow";

// Personas, mapped to the seeded directory edges on demo-001:
// Casey CASE_MANAGES, Pat GUARDIAN_OF, Sam TEACHES, Avery = admin.
const CASEY: AccessPrincipal = { personId: "casey-liu", kind: "case_manager" };
const PAT: AccessPrincipal = { personId: "pat-rivera", kind: "family" };
const SAM: AccessPrincipal = {
  personId: "sam-davies",
  kind: "special_ed_teacher",
};
const AVERY: AccessPrincipal = {
  personId: "avery-singh",
  kind: "administrator",
};

const MATTER = "demo-001";

interface Booted {
  readonly host: HostInstance;
  readonly docs: DocumentApi;
  readonly workflows: WorkflowApi;
}

async function boot(): Promise<Booted> {
  const sqlite = new Database(":memory:");
  sqlite.pragma("foreign_keys = ON");
  const dbClient = drizzle(sqlite);
  const { host } = await createTestHost({
    plugins: [
      breadcrumbPlugin,
      matterPlugin,
      workflowPlugin,
      documentPlugin,
      pwnPlugin,
      iepPlugin,
      iepMeetingPlugin,
      evaluationPlugin,
      eligibilityPlugin,
      directoryPlugin,
      messagesPlugin,
    ],
    dbClient,
  });
  return {
    host,
    docs: host.apiRegistry.get(documentApiRef),
    workflows: host.apiRegistry.get(workflowApiRef),
  };
}

describe("full IDEA journey — one student, role-switching", () => {
  let b: Booted;
  beforeEach(async () => {
    b = await boot();
  });

  const run = (name: string, input: object, p: AccessPrincipal) =>
    b.host.serverActionRegistry.run(name, input, {
      actor: p.personId,
      principal: p,
    });
  const state = (id: string) => b.workflows.getWorkflow(id)?.state;

  it("referral → eval → eligibility → IEP → ARD → signatures → active", async () => {
    const evalId = "j-eval";
    const eligId = "j-elig";
    const ardId = "j-ard";
    const iepId = "j-iep";

    // ── Case manager opens an initial evaluation ──────────────────
    expect(
      (
        await run(
          "evaluation.propose",
          {
            workflowId: evalId,
            matterId: MATTER,
            kind: "initial",
            summary: "Parent referral — reading + attention concerns.",
          },
          CASEY,
        )
      ).ok,
    ).toBe(true);
    await run("evaluation.skipReed", { workflowId: evalId }, CASEY);
    expect(state(evalId)).toBe("consent_pending");

    // ── Switch to the PARENT: grant consent to evaluate ───────────
    expect(
      (await run("evaluation.consentGranted", { workflowId: evalId }, PAT)).ok,
    ).toBe(true);
    expect(state(evalId)).toBe("testing");

    // ── Case manager records the completed report ─────────────────
    // (evaluatorOrCaseManagerOrAdmin; on demo-001 the evaluator isn't
    // edged, so the case manager files it — both are authorized.)
    await run(
      "evaluation.submitReport",
      { workflowId: evalId, summary: "Battery complete; SLD indicators." },
      CASEY,
    );
    expect(state(evalId)).toBe("report_ready");

    // ── Hand off → eligibility workflow is SPAWNED ────────────────
    expect(b.workflows.getWorkflow(eligId)).toBeUndefined();
    expect(
      (
        await run(
          "evaluation.handOffToEligibility",
          { workflowId: evalId, eligibilityWorkflowId: eligId },
          CASEY,
        )
      ).ok,
    ).toBe(true);
    expect(state(evalId)).toBe("eligibility_handoff");
    expect(b.workflows.getWorkflow(eligId)?.type).toBe("eligibility");
    expect(state(eligId)).toBe("pending");

    // ── Eligibility: convene + determine eligible ─────────────────
    await run("eligibility.convene", { workflowId: eligId }, CASEY);
    expect(
      (
        await run(
          "eligibility.determineEligible",
          {
            workflowId: eligId,
            category: "specific_learning_disability",
            basis: "PSW pattern; adverse educational impact documented.",
          },
          CASEY,
        )
      ).ok,
    ).toBe(true);
    expect(state(eligId)).toBe("eligible");

    // ── Case manager drafts the IEP + opens the ARD ───────────────
    b.docs.createDocument({
      id: iepId,
      matterId: MATTER,
      type: "iep",
      title: "Initial IEP",
      profile: {},
      state: "draft",
      source: "district",
      authorPartyId: CASEY.personId,
    });
    await run(
      "iep-meeting.createArd",
      {
        workflowId: ardId,
        matterId: MATTER,
        requiredRoles: ["parent", "lea_representative", "special_ed_teacher"],
        participants: [
          { personId: "pat-rivera", requiredRole: "parent", attendedAt: "2026-05-27T10:00:00Z" },
          { personId: "avery-singh", requiredRole: "lea_representative", attendedAt: "2026-05-27T10:00:00Z" },
          { personId: "sam-davies", requiredRole: "special_ed_teacher", attendedAt: "2026-05-27T10:00:00Z" },
        ],
      },
      CASEY,
    );

    // ── ARD: notice → convene → consensus → open signing ──────────
    await run("iep-meeting.sendNotice", { workflowId: ardId }, CASEY);
    expect(state(ardId)).toBe("notice_pending");
    await run("iep-meeting.conveneMeeting", { workflowId: ardId }, CASEY);
    expect(state(ardId)).toBe("in_meeting");
    await run("iep-meeting.consensusReached", { workflowId: ardId }, CASEY);
    expect(state(ardId)).toBe("reconciled");
    await run("iep-meeting.signAgreement", { workflowId: ardId }, CASEY);
    expect(state(ardId)).toBe("adjourned_recording");

    // Signatures were provisioned on the IEP body.
    expect(b.docs.listSignaturesForDocument(iepId).length).toBe(3);

    // ── The signing team: parent, LEA rep (admin), sped teacher ───
    await run(
      "iep.signAsRole",
      { documentId: iepId, matterId: MATTER, role: "parent", partyId: "pat-rivera", posture: "agree" },
      PAT,
    );
    expect(state(ardId)).toBe("adjourned_recording");
    await run(
      "iep.signAsRole",
      { documentId: iepId, matterId: MATTER, role: "lea_representative", partyId: "avery-singh", posture: "agree" },
      AVERY,
    );
    expect(state(ardId)).toBe("adjourned_recording");
    await run(
      "iep.signAsRole",
      { documentId: iepId, matterId: MATTER, role: "special_ed_teacher", partyId: "sam-davies", posture: "agree" },
      SAM,
    );

    // ── IEP is active — only teacher implementation remains ───────
    expect(state(ardId)).toBe("active");
    expect(b.workflows.getWorkflow(ardId)?.finalizedAt).toBeDefined();
    expect(
      b.docs.listSignaturesForDocument(iepId).every((s) => s.signedAt !== null),
    ).toBe(true);
  });

  // ── Decision-branch landings — every fork ends somewhere valid ──

  it("branch: parent refuses consent → consent_refused (terminal, no dead-end)", async () => {
    const id = "b-refuse";
    await run(
      "evaluation.propose",
      { workflowId: id, matterId: MATTER, kind: "initial", summary: "x" },
      CASEY,
    );
    await run("evaluation.skipReed", { workflowId: id }, CASEY);
    expect((await run("evaluation.consentRefused", { workflowId: id }, PAT)).ok).toBe(
      true,
    );
    expect(state(id)).toBe("consent_refused");
  });

  it("branch: REED finds no new data needed → no_additional_data_needed (terminal)", async () => {
    const id = "b-reed";
    await run(
      "evaluation.propose",
      { workflowId: id, matterId: MATTER, kind: "reevaluation", summary: "triennial" },
      CASEY,
    );
    await run("evaluation.startReed", { workflowId: id }, CASEY);
    expect(state(id)).toBe("reed_in_progress");
    expect(
      (await run("evaluation.determineNoMoreData", { workflowId: id }, CASEY)).ok,
    ).toBe(true);
    expect(state(id)).toBe("no_additional_data_needed");
  });

  it("branch: team finds not eligible → not_eligible (terminal)", async () => {
    const id = "b-noelig";
    await run("eligibility.open", { workflowId: id, matterId: MATTER }, CASEY);
    await run("eligibility.convene", { workflowId: id }, CASEY);
    expect(
      (
        await run(
          "eligibility.determineNotEligible",
          { workflowId: id, basis: "No adverse impact; 504 plan suffices." },
          CASEY,
        )
      ).ok,
    ).toBe(true);
    expect(state(id)).toBe("not_eligible");
  });

  it("branch: disagreement at the table → recess → reconvene → back in_meeting", async () => {
    const id = "b-recess";
    await run(
      "iep-meeting.createArd",
      {
        workflowId: id,
        matterId: MATTER,
        requiredRoles: ["parent"],
        participants: [
          { personId: "pat-rivera", requiredRole: "parent", attendedAt: "2026-05-27T10:00:00Z" },
        ],
      },
      CASEY,
    );
    await run("iep-meeting.sendNotice", { workflowId: id }, CASEY);
    await run("iep-meeting.conveneMeeting", { workflowId: id }, CASEY);
    expect((await run("iep-meeting.disagree", { workflowId: id }, CASEY)).ok).toBe(
      true,
    );
    expect(state(id)).toBe("recess_pending");
    await run("iep-meeting.reconvene", { workflowId: id }, CASEY);
    expect(state(id)).toBe("in_meeting");
  });
});
