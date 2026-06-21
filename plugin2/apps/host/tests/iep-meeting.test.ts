// iep-meeting plugin contract tests. Verifies the full pipeline:
//   - Machine is bound to the workflow row via stateMachines primitive.
//   - Guards see real context (requiredRoles + participants from row).
//   - State transitions through the framework refuse invalid orderings.
//   - Two-way mirror: workflow.state + timestamps + participants
//     reflect the latest snapshot after every advance.
//   - Signatures are collected on the IEP body via iep.signAsRole,
//     which fires signatures_complete back to this machine (see the
//     full-chain test below).

import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { beforeEach, describe, expect, it } from "vitest";
import type { AccessPrincipal } from "@plugin/core";
import {
  InMemoryAuditWriter,
  createTestHost,
  type HostInstance,
} from "@plugin/runtime";
import { workflowApiRef, type WorkflowApi } from "@plugin/workflow";
import { documentApiRef } from "@plugin/document";
import breadcrumbPlugin from "@plugin/plugin-breadcrumb";
import documentPlugin from "@plugin/plugin-document";
import directoryPlugin from "@plugin/plugin-directory";
import iepPlugin from "@plugin/plugin-iep";
import iepMeetingPlugin from "@plugin/plugin-iep-meeting";
import matterPlugin from "@plugin/plugin-matter";
import messagesPlugin from "@plugin/plugin-messages";
import pwnPlugin from "@plugin/plugin-pwn";
import workflowPlugin from "@plugin/plugin-workflow";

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

interface Booted {
  readonly host: HostInstance;
  readonly auditWriter: InMemoryAuditWriter;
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
      directoryPlugin,
      messagesPlugin,
    ],
    dbClient,
  });
  return {
    host,
    auditWriter: host.auditor.writer as InMemoryAuditWriter,
    workflows: host.apiRegistry.get(workflowApiRef),
  };
}

async function createArd(booted: Booted, opts?: {
  readonly workflowId?: string;
  readonly fullQuorum?: boolean;
}): Promise<string> {
  const id =
    opts?.workflowId ?? `ard-${Math.random().toString(36).slice(2, 10)}`;
  const participants = opts?.fullQuorum === false
    ? []
    : [
        { personId: "pat-rivera", requiredRole: "parent" as const, attendedAt: "2026-05-27T10:00:00Z" },
        { personId: "casey-liu", requiredRole: "lea_representative" as const, attendedAt: "2026-05-27T10:00:00Z" },
        { personId: "sam-davies", requiredRole: "special_ed_teacher" as const, attendedAt: "2026-05-27T10:00:00Z" },
      ];
  const result = await booted.host.serverActionRegistry.run(
    "iep-meeting.createArd",
    {
      workflowId: id,
      matterId: "demo-001",
      requiredRoles: ["parent", "lea_representative", "special_ed_teacher"],
      participants,
    },
    { actor: CASEY.personId, principal: CASEY },
  );
  if (!result.ok) throw new Error(`createArd failed: ${result.error}`);
  return id;
}

describe("iep-meeting: workflow lifecycle bound through framework primitive", () => {
  let booted: Booted;
  beforeEach(async () => {
    booted = await boot();
    booted.auditWriter.drain();
  });

  it("createArd rejects an invalid requiredRole (the 'sped_teacher' typo class) at validateInput", async () => {
    const result = await booted.host.serverActionRegistry.run(
      "iep-meeting.createArd",
      {
        workflowId: "ard-bad-role",
        matterId: "demo-001",
        requiredRoles: ["parent", "sped_teacher", "gen_ed_teacher"],
        participants: [],
      },
      { actor: CASEY.personId, principal: CASEY },
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toMatch(/invalid requiredRole "sped_teacher"/);
  });

  it("recordAttendance rejects a participant with an invalid requiredRole (§300.321 quorum-spoof guard)", async () => {
    const id = await createArd(booted);
    const result = await booted.host.serverActionRegistry.run(
      "iep-meeting.recordAttendance",
      { workflowId: id, participant: { personId: "x", requiredRole: "sped_teacher" } },
      { actor: CASEY.personId, principal: CASEY },
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toMatch(/participant\.requiredRole "sped_teacher" is invalid/);
  });

  it("happy path: send → convene → consensus → sign_agreement → adjourned_recording", async () => {
    const id = await createArd(booted);

    expect(
      (
        await booted.host.serverActionRegistry.run(
          "iep-meeting.sendNotice",
          { workflowId: id },
          { actor: CASEY.personId, principal: CASEY },
        )
      ).ok,
    ).toBe(true);
    expect(booted.workflows.getWorkflow(id)?.state).toBe("notice_pending");
    expect(booted.workflows.getWorkflow(id)?.noticeSentAt).toBeDefined();

    expect(
      (
        await booted.host.serverActionRegistry.run(
          "iep-meeting.conveneMeeting",
          { workflowId: id },
          { actor: CASEY.personId, principal: CASEY },
        )
      ).ok,
    ).toBe(true);
    expect(booted.workflows.getWorkflow(id)?.state).toBe("in_meeting");
    expect(booted.workflows.getWorkflow(id)?.heldAt).toBeDefined();

    expect(
      (
        await booted.host.serverActionRegistry.run(
          "iep-meeting.consensusReached",
          { workflowId: id },
          { actor: CASEY.personId, principal: CASEY },
        )
      ).ok,
    ).toBe(true);
    expect(booted.workflows.getWorkflow(id)?.state).toBe("reconciled");

    expect(
      (
        await booted.host.serverActionRegistry.run(
          "iep-meeting.signAgreement",
          { workflowId: id },
          { actor: CASEY.personId, principal: CASEY },
        )
      ).ok,
    ).toBe(true);
    expect(booted.workflows.getWorkflow(id)?.state).toBe("adjourned_recording");
  });

  it("sibling signatures_complete event takes us from adjourned_recording → active", async () => {
    const id = await createArd(booted);
    await booted.host.serverActionRegistry.run("iep-meeting.sendNotice", { workflowId: id }, { actor: CASEY.personId, principal: CASEY });
    await booted.host.serverActionRegistry.run("iep-meeting.conveneMeeting", { workflowId: id }, { actor: CASEY.personId, principal: CASEY });
    await booted.host.serverActionRegistry.run("iep-meeting.consensusReached", { workflowId: id }, { actor: CASEY.personId, principal: CASEY });
    await booted.host.serverActionRegistry.run("iep-meeting.signAgreement", { workflowId: id }, { actor: CASEY.personId, principal: CASEY });
    // iep.signAsRole fires this event when the last required signature
    // lands. Here we exercise the transition directly; the full-chain
    // test below drives it through real per-role signing.
    const result = await booted.host.serverActionRegistry.run(
      "iep-meeting.signaturesComplete",
      { workflowId: id },
      { actor: CASEY.personId, principal: CASEY },
    );
    expect(result.ok).toBe(true);
    expect(booted.workflows.getWorkflow(id)?.state).toBe("active");
    expect(booted.workflows.getWorkflow(id)?.finalizedAt).toBeDefined();
  });

  it("machine refuses out-of-order events", async () => {
    const id = await createArd(booted);
    // consensus before convene → refused at the machine layer
    const r = await booted.host.serverActionRegistry.run(
      "iep-meeting.consensusReached",
      { workflowId: id },
      { actor: CASEY.personId, principal: CASEY },
    );
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.error.toLowerCase()).toContain("did not apply in state");
    // workflow row should not have moved
    expect(booted.workflows.getWorkflow(id)?.state).toBe("proposed");
  });

  it("quorum guard refuses convene when participants are missing", async () => {
    const id = await createArd(booted, { fullQuorum: false });
    await booted.host.serverActionRegistry.run("iep-meeting.sendNotice", { workflowId: id }, { actor: CASEY.personId, principal: CASEY });
    // Required roles declared but no attendees → quorumGate refuses
    const r = await booted.host.serverActionRegistry.run(
      "iep-meeting.conveneMeeting",
      { workflowId: id },
      { actor: CASEY.personId, principal: CASEY },
    );
    expect(r.ok).toBe(false);
    if (r.ok) return;
    // convene_meeting IS valid in notice_pending — it's the quorum GUARD
    // that refused. The message must not falsely call the event invalid; it
    // names the precondition/guard cause instead.
    expect(r.error.toLowerCase()).toMatch(/precondition|guard/);
    expect(booted.workflows.getWorkflow(id)?.state).toBe("notice_pending");
  });

  it("recess branch: in_meeting → recess_pending → in_meeting via reconvene", async () => {
    const id = await createArd(booted);
    await booted.host.serverActionRegistry.run("iep-meeting.sendNotice", { workflowId: id }, { actor: CASEY.personId, principal: CASEY });
    await booted.host.serverActionRegistry.run("iep-meeting.conveneMeeting", { workflowId: id }, { actor: CASEY.personId, principal: CASEY });
    expect(
      (
        await booted.host.serverActionRegistry.run(
          "iep-meeting.disagree",
          { workflowId: id },
          { actor: CASEY.personId, principal: CASEY },
        )
      ).ok,
    ).toBe(true);
    expect(booted.workflows.getWorkflow(id)?.state).toBe("recess_pending");
    expect(booted.workflows.getWorkflow(id)?.recessStartedAt).toBeDefined();
    expect(booted.workflows.getWorkflow(id)?.recessEndsAt).toBeDefined();

    // From recess, consensus is NOT valid until reconvene
    expect(
      (
        await booted.host.serverActionRegistry.run(
          "iep-meeting.consensusReached",
          { workflowId: id },
          { actor: CASEY.personId, principal: CASEY },
        )
      ).ok,
    ).toBe(false);

    expect(
      (
        await booted.host.serverActionRegistry.run(
          "iep-meeting.reconvene",
          { workflowId: id },
          { actor: CASEY.personId, principal: CASEY },
        )
      ).ok,
    ).toBe(true);
    expect(booted.workflows.getWorkflow(id)?.state).toBe("in_meeting");
  });

  it("force_implementation: admin-only; case_manager refused at policy layer", async () => {
    const id = await createArd(booted);
    await booted.host.serverActionRegistry.run("iep-meeting.sendNotice", { workflowId: id }, { actor: CASEY.personId, principal: CASEY });
    await booted.host.serverActionRegistry.run("iep-meeting.conveneMeeting", { workflowId: id }, { actor: CASEY.personId, principal: CASEY });
    await booted.host.serverActionRegistry.run("iep-meeting.disagree", { workflowId: id }, { actor: CASEY.personId, principal: CASEY });

    // case_manager refused at policy
    expect(
      (
        await booted.host.serverActionRegistry.run(
          "iep-meeting.forceImplementation",
          { workflowId: id },
          { actor: CASEY.personId, principal: CASEY },
        )
      ).ok,
    ).toBe(false);

    // admin succeeds
    expect(
      (
        await booted.host.serverActionRegistry.run(
          "iep-meeting.forceImplementation",
          { workflowId: id },
          { actor: AVERY.personId, principal: AVERY },
        )
      ).ok,
    ).toBe(true);
    expect(booted.workflows.getWorkflow(id)?.state).toBe("forced_implementation");
  });

  it("transfer-in adopt: proposed → active directly via adopt_as_transferred", async () => {
    const id = await createArd(booted);
    expect(
      (
        await booted.host.serverActionRegistry.run(
          "iep-meeting.adoptAsTransferred",
          { workflowId: id, priorDistrict: "Window Rock USD" },
          { actor: CASEY.personId, principal: CASEY },
        )
      ).ok,
    ).toBe(true);
    expect(booted.workflows.getWorkflow(id)?.state).toBe("active");
  });

  it("supersede: active → superseded (terminal)", async () => {
    const id = await createArd(booted);
    await booted.host.serverActionRegistry.run("iep-meeting.adoptAsTransferred", { workflowId: id, priorDistrict: "X" }, { actor: CASEY.personId, principal: CASEY });
    expect(
      (
        await booted.host.serverActionRegistry.run(
          "iep-meeting.supersede",
          { workflowId: id, bySupersedingVersionId: "ard-v2" },
          { actor: CASEY.personId, principal: CASEY },
        )
      ).ok,
    ).toBe(true);
    expect(booted.workflows.getWorkflow(id)?.state).toBe("superseded");
  });

  it("family attempts sendNotice: denied at policy", async () => {
    const id = await createArd(booted);
    expect(
      (
        await booted.host.serverActionRegistry.run(
          "iep-meeting.sendNotice",
          { workflowId: id },
          { actor: PAT.personId, principal: PAT },
        )
      ).ok,
    ).toBe(false);
  });

  it("sped teacher attempts createArd: denied at policy", async () => {
    const r = await booted.host.serverActionRegistry.run(
      "iep-meeting.createArd",
      {
        workflowId: "ard-fail",
        matterId: "demo-001",
        requiredRoles: ["parent"],
      },
      { actor: SAM.personId, principal: SAM },
    );
    expect(r.ok).toBe(false);
  });

  // The full chain end-to-end through the UI signing path: every hop
  // from proposed to active, with signatures provisioned on the IEP
  // body the way the workflow-detail "Open signing" affordance fires
  // it, then each §300.321 signer committing via iep.signAsRole. This
  // is the chain HANDOFF flagged as "never driven on one go."
  it("full ARD chain proposed → active: signAgreement provisions IEP signatures, each signer commits, last signature finalizes", async () => {
    const docs = booted.host.apiRegistry.get(documentApiRef);
    docs.createDocument({
      id: "doc-iep-chain",
      matterId: "demo-001",
      type: "iep",
      title: "Diego's IEP (chain test)",
      profile: {},
      state: "draft",
      source: "district",
      authorPartyId: CASEY.personId,
    });

    // The team: parent (Pat), LEA representative (Avery — the
    // iep.signAsRole policy reserves lea_representative for an
    // administrator), special-ed teacher (Sam).
    const id = "ard-chain";
    const run = (name: string, input: object, p: AccessPrincipal) =>
      booted.host.serverActionRegistry.run(name, input, {
        actor: p.personId,
        principal: p,
      });

    expect(
      (
        await run(
          "iep-meeting.createArd",
          {
            workflowId: id,
            matterId: "demo-001",
            requiredRoles: [
              "parent",
              "lea_representative",
              "special_ed_teacher",
            ],
            participants: [
              { personId: "pat-rivera", requiredRole: "parent", attendedAt: "2026-05-27T10:00:00Z" },
              { personId: "avery-singh", requiredRole: "lea_representative", attendedAt: "2026-05-27T10:00:00Z" },
              { personId: "sam-davies", requiredRole: "special_ed_teacher", attendedAt: "2026-05-27T10:00:00Z" },
            ],
          },
          CASEY,
        )
      ).ok,
    ).toBe(true);

    await run("iep-meeting.sendNotice", { workflowId: id }, CASEY);
    await run("iep-meeting.conveneMeeting", { workflowId: id }, CASEY);
    await run("iep-meeting.consensusReached", { workflowId: id }, CASEY);

    // No signatures provisioned until signing opens.
    expect(docs.listSignaturesForDocument("doc-iep-chain").length).toBe(0);

    expect(
      (await run("iep-meeting.signAgreement", { workflowId: id }, CASEY)).ok,
    ).toBe(true);
    expect(booted.workflows.getWorkflow(id)?.state).toBe(
      "adjourned_recording",
    );

    // signAgreement fired iep.openSigning: one requirement per
    // participant, none signed yet.
    const provisioned = docs.listSignaturesForDocument("doc-iep-chain");
    expect(provisioned.length).toBe(3);
    expect(provisioned.every((s) => s.signedAt === null)).toBe(true);
    expect([...provisioned].map((s) => s.role).sort()).toEqual([
      "lea_representative",
      "parent",
      "special_ed_teacher",
    ]);

    // Each signer commits on the IEP body. ARD stays in
    // adjourned_recording until the last one lands.
    expect(
      (
        await run(
          "iep.signAsRole",
          {
            documentId: "doc-iep-chain",
            matterId: "demo-001",
            role: "parent",
            partyId: "pat-rivera",
            posture: "agree",
          },
          PAT,
        )
      ).ok,
    ).toBe(true);
    expect(booted.workflows.getWorkflow(id)?.state).toBe(
      "adjourned_recording",
    );

    expect(
      (
        await run(
          "iep.signAsRole",
          {
            documentId: "doc-iep-chain",
            matterId: "demo-001",
            role: "lea_representative",
            partyId: "avery-singh",
            posture: "agree",
          },
          AVERY,
        )
      ).ok,
    ).toBe(true);
    expect(booted.workflows.getWorkflow(id)?.state).toBe(
      "adjourned_recording",
    );

    // Last required signature → auto-fires signaturesComplete → active.
    expect(
      (
        await run(
          "iep.signAsRole",
          {
            documentId: "doc-iep-chain",
            matterId: "demo-001",
            role: "special_ed_teacher",
            partyId: "sam-davies",
            posture: "agree_with_exceptions",
          },
          SAM,
        )
      ).ok,
    ).toBe(true);
    expect(booted.workflows.getWorkflow(id)?.state).toBe("active");
    expect(booted.workflows.getWorkflow(id)?.finalizedAt).toBeDefined();

    const signed = docs.listSignaturesForDocument("doc-iep-chain");
    expect(signed.every((s) => s.signedAt !== null)).toBe(true);
  });

  // §300.321 signing floor — DENY paths. iep.signAsRole is floor:true:
  // all([ $target.partyId === $persona.id, any([ one role-binding branch
  // per persona kind ]) ]). The chain test above drives only ALLOW paths,
  // so a mutation dropping a branch's role-equals leg, or flipping the
  // partyId leg to a constant, would pass silently. These pin both legs.
  //
  // Each asserts the denial is at the POLICY stage ("policy:" prefix from
  // serverActionRegistry). That matters: with no signable ARD provisioned,
  // a policy-ALLOW mutation would still fail in the handler (isIepSignable
  // false), so a bare ok===false would pass under mutation and guard
  // nothing — the "policy:" assertion is what flips when the policy breaks.
  // The policy evaluates on the target bag before any document lookup, so
  // these need no document/ARD setup.
  it("signAsRole denies a signer claiming a role their persona kind does not hold (role-binding leg)", async () => {
    // Pat is family; family binds ONLY to role 'parent'. Claiming the
    // LEA-representative slot (reserved for an administrator) must deny —
    // the partyId leg passes (she signs as herself), isolating the role leg.
    const r = await booted.host.serverActionRegistry.run(
      "iep.signAsRole",
      {
        documentId: "doc-any",
        matterId: "demo-001",
        role: "lea_representative",
        partyId: "pat-rivera",
        posture: "agree",
      },
      { actor: PAT.personId, principal: PAT },
    );
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.error).toContain("policy:");
  });

  it("signAsRole denies signing under another person's partyId (anti-impersonation leg)", async () => {
    // Pat is family and 'parent' is her correct role, but she passes
    // Avery's partyId — the $target.partyId === $persona.id leg must deny,
    // isolating the anti-impersonation check from the role binding.
    const r = await booted.host.serverActionRegistry.run(
      "iep.signAsRole",
      {
        documentId: "doc-any",
        matterId: "demo-001",
        role: "parent",
        partyId: "avery-singh",
        posture: "agree",
      },
      { actor: PAT.personId, principal: PAT },
    );
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.error).toContain("policy:");
  });

  it("iep.openSigning is idempotent: re-firing signAgreement-style provisioning does not duplicate slots", async () => {
    const docs = booted.host.apiRegistry.get(documentApiRef);
    docs.createDocument({
      id: "doc-iep-idem",
      matterId: "demo-001",
      type: "iep",
      title: "Idempotency target",
      profile: {},
      state: "draft",
      source: "district",
      authorPartyId: CASEY.personId,
    });
    const id = await createArd(booted, { workflowId: "ard-idem" });
    await booted.host.serverActionRegistry.run("iep-meeting.sendNotice", { workflowId: id }, { actor: CASEY.personId, principal: CASEY });
    await booted.host.serverActionRegistry.run("iep-meeting.conveneMeeting", { workflowId: id }, { actor: CASEY.personId, principal: CASEY });
    await booted.host.serverActionRegistry.run("iep-meeting.consensusReached", { workflowId: id }, { actor: CASEY.personId, principal: CASEY });
    await booted.host.serverActionRegistry.run("iep-meeting.signAgreement", { workflowId: id }, { actor: CASEY.personId, principal: CASEY });
    expect(docs.listSignaturesForDocument("doc-iep-idem").length).toBe(3);
    // Fire openSigning again directly — must not throw on the PK and
    // must not add rows.
    const r = await booted.host.serverActionRegistry.run(
      "iep.openSigning",
      { matterId: "demo-001", workflowId: id },
      { actor: CASEY.personId, principal: CASEY },
    );
    expect(r.ok).toBe(true);
    expect(docs.listSignaturesForDocument("doc-iep-idem").length).toBe(3);
  });

  it("openSigning provisions from the named ARD, not an arbitrary older ARD on the matter", async () => {
    const docs = booted.host.apiRegistry.get(documentApiRef);
    docs.createDocument({
      id: "doc-iep-multi",
      matterId: "demo-001",
      type: "iep",
      title: "IEP (multi-ARD matter)",
      profile: {},
      state: "draft",
      source: "district",
      authorPartyId: CASEY.personId,
    });
    // An OLDER ARD, inserted FIRST — listWorkflowsForMatter has no ORDER
    // BY, so a type-only .find (the bug) would return this stale row.
    booted.workflows.createWorkflow({
      id: "ard-old",
      matterId: "demo-001",
      type: "ard",
      machineId: "iep-meeting.ardLifecycle",
      state: "active",
      requiredRoles: ["parent"],
      participants: [
        { personId: "stale-person", requiredRole: "parent", attendedAt: "2026-01-01T00:00:00Z" },
      ],
      metadata: {},
    });
    // The ARD that actually adjourned to signature collection.
    booted.workflows.createWorkflow({
      id: "ard-new",
      matterId: "demo-001",
      type: "ard",
      machineId: "iep-meeting.ardLifecycle",
      state: "adjourned_recording",
      requiredRoles: ["parent", "lea_representative", "special_ed_teacher"],
      participants: [
        { personId: "pat-rivera", requiredRole: "parent", attendedAt: "2026-05-27T10:00:00Z" },
        { personId: "avery-singh", requiredRole: "lea_representative", attendedAt: "2026-05-27T10:00:00Z" },
        { personId: "sam-davies", requiredRole: "special_ed_teacher", attendedAt: "2026-05-27T10:00:00Z" },
      ],
      metadata: {},
    });
    const r = await booted.host.serverActionRegistry.run(
      "iep.openSigning",
      { matterId: "demo-001", workflowId: "ard-new" },
      { actor: CASEY.personId, principal: CASEY },
    );
    expect(r.ok).toBe(true);
    const sigs = docs.listSignaturesForDocument("doc-iep-multi");
    // Slots come from ard-new's three signers — NOT ard-old's stale roster.
    expect(sigs.map((s) => s.partyId).sort()).toEqual([
      "avery-singh",
      "pat-rivera",
      "sam-davies",
    ]);
    expect(sigs.some((s) => s.partyId === "stale-person")).toBe(false);
  });

  it("openSigning provisions nothing for an ARD that has not adjourned to signing (state precondition bounds the open policy)", async () => {
    const docs = booted.host.apiRegistry.get(documentApiRef);
    docs.createDocument({
      id: "doc-iep-early",
      matterId: "demo-001",
      type: "iep",
      title: "IEP (pre-signing)",
      profile: {},
      state: "draft",
      source: "district",
      authorPartyId: CASEY.personId,
    });
    // An ARD still mid-lifecycle (not adjourned_recording), with a full
    // roster — a direct openSigning call must NOT provision signatures yet.
    booted.workflows.createWorkflow({
      id: "ard-early",
      matterId: "demo-001",
      type: "ard",
      machineId: "iep-meeting.ardLifecycle",
      state: "in_meeting",
      requiredRoles: ["parent"],
      participants: [
        { personId: "pat-rivera", requiredRole: "parent", attendedAt: "2026-05-27T10:00:00Z" },
      ],
      metadata: {},
    });
    const r = await booted.host.serverActionRegistry.run<{
      readonly provisioned: number;
    }>(
      "iep.openSigning",
      { matterId: "demo-001", workflowId: "ard-early" },
      { actor: CASEY.personId, principal: CASEY },
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.provisioned).toBe(0);
    expect(docs.listSignaturesForDocument("doc-iep-early").length).toBe(0);
  });
});
