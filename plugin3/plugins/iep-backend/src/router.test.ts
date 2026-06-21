/**
 * The IEP signing cycle end-to-end over a real boot — the capstone that proves
 * the (formerly cyclic) iep ↔ iep-meeting flow works acyclically:
 *   createIep → (ARD: notice → quorum → convene → consensus → signAgreement, which
 *   PROVISIONS signature slots on the IEP) → each required signer signs their slot
 *   (kind↔role gate) → the LAST signature advances the ARD → active AND flips the
 *   IEP document → active.
 * Plus the gates: edit locked after adjournment, sign blocked before adjournment,
 * wrong-role sign denied.
 */
import { describe, it, expect } from "vitest";
import { coreServices, createBackendPlugin, type DeadlinesService } from "@keystone/backend-plugin-api";
import { bootTestBackend, type TestBackend } from "@keystone/backend-test-utils";
import { DirectoryPredicate } from "@keystone/plugin-directory-common";
import { directoryServiceFactory, directoryServiceRef, type DirectoryService } from "@keystone/plugin-directory-backend";
import { documentServiceFactory, documentServiceRef, type DocumentService } from "@keystone/plugin-document-backend";
import { workflowServiceFactory } from "@keystone/plugin-workflow-backend";
import { matterServiceFactory } from "@keystone/plugin-matter-backend";
import { fileStoreServiceFactory, fileStoreServiceRef, type FileStore } from "@keystone/plugin-files-backend";
import { iepMeetingBackendPlugin, type ArdRouter } from "@keystone/plugin-iep-meeting-backend";
import { iepBackendPlugin, type IepRouter } from "./index.js";

const M = "m-9";
const casey = { id: "casey", kind: "case_manager" };
const avery = { id: "avery", kind: "administrator" }; // signs as lea_representative
const pat = { id: "pat", kind: "family" }; // signs as parent
const pat2 = { id: "pat2", kind: "family" }; // the SECOND guardian (two-parent matters)
const sam = { id: "sam", kind: "special_ed_teacher" }; // signs as special_ed_teacher
const ROLES = ["parent", "lea_representative", "special_ed_teacher"] as const;
const PERSON_BY_ROLE: Record<string, string> = { parent: "pat", lea_representative: "avery", special_ed_teacher: "sam" };

async function boot(): Promise<{ t: TestBackend; docs: DocumentService; deadlines: DeadlinesService; fileStore: FileStore }> {
  let dir: DirectoryService | undefined;
  let documents: DocumentService | undefined;
  let dl: DeadlinesService | undefined;
  let store: FileStore | undefined;
  const seed = createBackendPlugin({
    pluginId: "seed",
    register(reg) {
      reg.registerInit({
        deps: { directory: directoryServiceRef, documents: documentServiceRef, deadlines: coreServices.deadlines, fileStore: fileStoreServiceRef },
        init: ({ directory, documents: d, deadlines, fileStore: fs }) => {
          dir = directory;
          documents = d;
          dl = deadlines;
          store = fs;
        },
      });
    },
  });
  const t = await bootTestBackend({
    features: [workflowServiceFactory, directoryServiceFactory, documentServiceFactory, matterServiceFactory, fileStoreServiceFactory, iepMeetingBackendPlugin, iepBackendPlugin, seed],
  });
  dir!.addEdge({ predicate: DirectoryPredicate.CASE_MANAGES, subject: "casey", object: M });
  dir!.addEdge({ predicate: DirectoryPredicate.GUARDIAN_OF, subject: "pat", object: M });
  dir!.addEdge({ predicate: DirectoryPredicate.GUARDIAN_OF, subject: "pat2", object: M });
  dir!.addEdge({ predicate: DirectoryPredicate.TEACHES, subject: "sam", object: M });
  // avery (administrator) bypasses matter-access by kind.
  return { t, docs: documents!, deadlines: dl!, fileStore: store! };
}

describe("IEP signing cycle — end-to-end over a real boot", () => {
  it("createIep → ARD adjourns (provisions slots) → all signers sign → ARD + IEP go active", async () => {
    const { t, docs, deadlines, fileStore } = await boot();
    const ard = t.client<ArdRouter>("iep-meeting", casey);
    const iepCasey = t.client<IepRouter>("iep", casey);
    try {
      const iep = await iepCasey.create.mutate({ matterId: M, title: "Sam's IEP" });
      expect(iep.state).toBe("draft");
      const iepId = iep.id;
      // READINESS, pre-ARD: no stage workflows on this boot → the two structural
      // gates only, both unsatisfied (no meeting yet; no slots provisioned).
      expect(iep.readiness.ready).toBe(false);
      expect(iep.readiness.gates.map((g) => [g.id, g.satisfied])).toEqual([
        ["meeting", false],
        ["signatures", false],
      ]);
      expect(iep.readiness.gates[0]?.detail).toBe("Not scheduled yet");
      // create recorded v1 of the content history.
      expect(docs.listVersionsForDocument(iepId).map((v) => v.changeSummary)).toEqual(["Created"]);
      await iepCasey.updateSections.mutate({ iepId, sections: { presentLevels: "present levels…", lre: "General-education setting with resource support" } });
      // updateSections appended v2 — a "commit" on the body, authored by the editor.
      const versions = docs.listVersionsForDocument(iepId);
      expect(versions.map((v) => v.versionN)).toEqual([1, 2]);
      expect(versions[1]).toMatchObject({ changeSummary: "Updated sections", createdByPartyId: "casey" });
      expect((versions[1]?.snapshot as { profile?: { body?: Record<string, unknown> } }).profile?.body).toMatchObject({ presentLevels: "present levels…" });

      const a = await ard.createArd.mutate({ matterId: M, requiredRoles: [...ROLES] });
      // sign before adjournment → blocked
      await expect(t.client<IepRouter>("iep", pat).signAsRole.mutate({ iepId, role: "parent", posture: "agree" })).rejects.toMatchObject({
        data: { code: "CONFLICT" },
      });

      // drive the ARD to adjourned_recording (provisions 3 signature slots on the IEP)
      await ard.sendNotice.mutate({ workflowId: a.id });
      for (const role of ROLES) {
        await ard.recordAttendance.mutate({
          workflowId: a.id,
          participant: { personId: PERSON_BY_ROLE[role]!, requiredRole: role, attendedAt: "2026-06-10T15:00:00.000Z" },
        });
      }
      await ard.conveneMeeting.mutate({ workflowId: a.id });
      await ard.consensusReached.mutate({ workflowId: a.id });
      await ard.signAgreement.mutate({ workflowId: a.id });

      // edit is now locked
      await expect(iepCasey.updateSections.mutate({ iepId, sections: { presentLevels: "x" } })).rejects.toMatchObject({ data: { code: "CONFLICT" } });

      // Adjournment SHARED the document: pending_signatures is post-share, so
      // the FAMILY can read the very IEP they must sign (the FERPA share moment).
      const patView = await t.client<IepRouter>("iep", pat).getIep.query({ iepId });
      expect(patView.state).toBe("pending_signatures");

      // 3 unsigned slots provisioned
      const provisioned = await iepCasey.getIep.query({ iepId });
      expect(provisioned.signatures.map((s) => s.role).sort()).toEqual([...ROLES].sort());
      expect(provisioned.allSigned).toBe(false);
      // the ARD is adjourned_recording → the signing window is open (the affordance).
      expect(provisioned.signingOpen).toBe(true);
      // READINESS mirrors the same facts the mutations gate on: the meeting gate
      // is the signing window (signAsRole succeeded below ⇔ this gate is green).
      expect(provisioned.readiness.ready).toBe(false);
      expect(provisioned.readiness.gates.find((g) => g.id === "meeting")).toMatchObject({ satisfied: true, detail: "Adjourned — signing open" });
      expect(provisioned.readiness.gates.find((g) => g.id === "signatures")).toMatchObject({ satisfied: false, detail: "0 of 3 signed" });

      // wrong-role sign denied: pat (family) cannot sign as lea_representative
      await expect(t.client<IepRouter>("iep", pat).signAsRole.mutate({ iepId, role: "lea_representative", posture: "agree" })).rejects.toMatchObject({
        data: { code: "FORBIDDEN" },
      });

      // each signer signs their own slot
      const afterPat = await t.client<IepRouter>("iep", pat).signAsRole.mutate({ iepId, role: "parent", posture: "agree" });
      expect(afterPat.allSigned).toBe(false);

      // IN-WINDOW self-correction: while the window is open, a signer may
      // withdraw and sign again (change of mind mid-recording). The slot opens
      // (signedAt null, revokedAt stamped) and the re-sign lands cleanly —
      // the exact recovery path that must exist wherever withdraw is offered.
      const afterWithdraw = await t.client<IepRouter>("iep", pat).revokeSignature.mutate({ iepId, role: "parent" });
      const withdrawnSlot = afterWithdraw.signatures.find((s) => s.role === "parent");
      expect(withdrawnSlot).toMatchObject({ signedAt: null, stale: false });
      expect(withdrawnSlot?.revokedAt).not.toBeNull();
      const afterResign = await t.client<IepRouter>("iep", pat).signAsRole.mutate({ iepId, role: "parent", posture: "agree" });
      expect(afterResign.signatures.find((s) => s.role === "parent")?.signedAt).not.toBeNull();

      await t.client<IepRouter>("iep", avery).signAsRole.mutate({ iepId, role: "lea_representative", posture: "agree" });
      const afterLast = await t.client<IepRouter>("iep", sam).signAsRole.mutate({ iepId, role: "special_ed_teacher", posture: "agree_with_exceptions" });

      // the last signature completed the cycle: IEP active, all signed.
      expect(afterLast.allSigned).toBe(true);
      expect(afterLast.state).toBe("active");
      // the ARD advanced to active → the signing window has closed.
      expect(afterLast.signingOpen).toBe(false);
      // …and the ARD was advanced to active (the iep→iep-meeting completion).
      expect((await ard.getArd.query({ workflowId: a.id })).state).toBe("active");
      // The §300.324(b) annual-review clock armed with the activation — pending,
      // family-visible, targeted at the ARD (so it renders on the Change rail).
      const review = deadlines.listForTargets([a.id]).filter((d) => d.clockId === "annual_review");
      expect(review).toHaveLength(1);
      expect(review[0]).toMatchObject({ channel: "iep-meeting", satisfiedAt: null, firedAt: null });
      expect(review[0]?.notice).toMatchObject({ visibility: "family", title: "Annual review due" });
      // §300.320(a)(3): activation ARMS the first progress-reporting period (P7b).
      const progress = deadlines.listForTargets([M]).filter((d) => d.clockId === "progress:1");
      expect(progress).toHaveLength(1);
      expect(progress[0]?.notice).toMatchObject({ visibility: "family", title: "A progress update is due" });

      // FINALIZE-ON-EXECUTION (P7a): the signed instrument froze as an artifact
      // of record — the family downloads exactly what the team signed.
      const artifact = docs.listDocumentsForMatter(M).find((d) => d.type === "file");
      expect(artifact).toMatchObject({ state: "sent", title: "Signed — Sam's IEP" });
      const aProfile = artifact!.profile as { sha256: string; sourceDocumentId: string; sourceVersionN: number };
      expect(aProfile.sourceDocumentId).toBe(iepId);
      expect(aProfile.sourceVersionN).toBe(2); // the version the signatures cover
      const frozen = fileStore.get(aProfile.sha256);
      expect(frozen).toBeDefined();
      const html = frozen!.data.toString("utf8");
      expect(html).toContain("present levels…"); // the signed body, in the artifact
      expect(html).toContain("Executed"); // the execution note
      expect(html).toContain("parent"); // the signature block
      // IDEMPOTENT under a retry/race: the artifact id is deterministic per
      // (document, version), so exactly ONE executed artifact exists — a second
      // finalize (re-signing path, racing last-signers) never double-creates.
      expect(docs.listDocumentsForMatter(M).filter((d) => d.type === "file")).toHaveLength(1);

      // READINESS: every gate satisfied; the report agrees with the activation.
      expect(afterLast.readiness.ready).toBe(true);
      expect(afterLast.readiness.gates.every((g) => g.satisfied)).toBe(true);
      expect(afterLast.readiness.gates.find((g) => g.id === "signatures")?.detail).toBe("3 of 3 signed");

      // Every signature is BOUND to the version in force when signed (v2 — the last
      // edit before the meeting locked editing). The binding is what makes the
      // signed IEP a frozen legal record: a later amendment is a NEW version these
      // signatures do not cover (slice d).
      expect(afterLast.signatures.map((s) => s.signedVersionN)).toEqual([2, 2, 2]);

      // STALENESS regression: a version appended ABOVE the signed one (the
      // amendment path writes versions via the document service) must flip the
      // signatures gate — a signature bound to v2 does not cover v3.
      docs.addVersion({ documentId: iepId, snapshot: { title: "Sam's IEP", profile: {} }, changeSummary: "Amendment", createdByPartyId: "casey" });
      const afterAmend = await iepCasey.getIep.query({ iepId });
      const sigGate = afterAmend.readiness.gates.find((g) => g.id === "signatures");
      expect(sigGate?.satisfied).toBe(false);
      expect(sigGate?.detail).toContain("cover an earlier version");
      expect(afterAmend.readiness.ready).toBe(false);
      expect(afterAmend.allSigned).toBe(false); // a stale signing no longer binds

      // Re-signing the stale slot through the ROUTER is window-gated: the ARD is
      // `active`, not `adjourned_recording`, so signAsRole 409s — the lawful
      // re-sign cycle opens with the AMENDMENT's new signing window (the acts
      // substrate already supports it; see the document-service re-sign tests).
      await expect(t.client<IepRouter>("iep", pat).signAsRole.mutate({ iepId, role: "parent", posture: "agree" })).rejects.toMatchObject({
        data: { code: "CONFLICT" },
      });

      // REVOCATION is WINDOW-GATED exactly like signing: the IEP executed (the
      // ARD left adjourned_recording), so the signature record is SEALED.
      // Withdrawing now would strand an in-force document — "active" yet
      // unsigned, with no open window to re-sign (the live bug this guards).
      // The post-execution remedies are an amendment (new version, new window)
      // or, for a parent, CONSENT revocation via the consent flow — never an
      // erasure of the executed record.
      await expect(t.client<IepRouter>("iep", pat).revokeSignature.mutate({ iepId, role: "parent" })).rejects.toMatchObject({
        data: { code: "CONFLICT" },
      });
      // …and the record is intact: still active, the parent slot still signed.
      const sealed = await iepCasey.getIep.query({ iepId });
      expect(sealed.state).toBe("active");
      expect(sealed.signatures.find((s) => s.role === "parent")?.signedAt).not.toBeNull();
    } finally {
      await t.stop();
    }
  });

  it("editable gate keys off the NEWEST ARD, not the oldest (supersession)", async () => {
    const { t } = await boot();
    const ard = t.client<ArdRouter>("iep-meeting", casey);
    const iepCasey = t.client<IepRouter>("iep", casey);
    try {
      const iep = await iepCasey.create.mutate({ matterId: M, title: "Sam's IEP" });
      // An OLD ARD left in `proposed` (abandoned), then a NEWER ARD driven to
      // adjourned_recording. The editable gate must follow the NEWER one.
      await ard.createArd.mutate({ matterId: M, requiredRoles: [...ROLES] }); // stale, stays proposed
      const live = await ard.createArd.mutate({ matterId: M, requiredRoles: [...ROLES] });
      await ard.sendNotice.mutate({ workflowId: live.id });
      for (const role of ROLES) {
        await ard.recordAttendance.mutate({
          workflowId: live.id,
          participant: { personId: PERSON_BY_ROLE[role]!, requiredRole: role, attendedAt: "2026-06-10T15:00:00.000Z" },
        });
      }
      await ard.conveneMeeting.mutate({ workflowId: live.id });
      await ard.consensusReached.mutate({ workflowId: live.id });
      await ard.signAgreement.mutate({ workflowId: live.id });

      // With the bug (oldest ARD = proposed), this edit would WRONGLY succeed.
      await expect(iepCasey.updateSections.mutate({ iepId: iep.id, sections: { presentLevels: "late edit" } })).rejects.toMatchObject({
        data: { code: "CONFLICT" },
      });
    } finally {
      await t.stop();
    }
  });
});

/** Drive a fresh ARD through notice → quorum → convene → consensus → signAgreement. */
async function adjournNewArd(t: TestBackend): Promise<string> {
  const ard = t.client<ArdRouter>("iep-meeting", casey);
  const a = await ard.createArd.mutate({ matterId: M, requiredRoles: [...ROLES] });
  await ard.sendNotice.mutate({ workflowId: a.id });
  for (const role of ROLES) {
    await ard.recordAttendance.mutate({
      workflowId: a.id,
      participant: { personId: PERSON_BY_ROLE[role]!, requiredRole: role, attendedAt: "2026-06-10T15:00:00.000Z" },
    });
  }
  await ard.conveneMeeting.mutate({ workflowId: a.id });
  await ard.consensusReached.mutate({ workflowId: a.id });
  await ard.signAgreement.mutate({ workflowId: a.id });
  return a.id;
}

const sign = (t: TestBackend, who: { id: string; kind: string }, iepId: string, role: string, posture: "agree" | "agree_with_exceptions" | "disagree" = "agree") =>
  t.client<IepRouter>("iep", who).signAsRole.mutate({ iepId, role, posture });

describe("§300.300 outcome paths + the amendment re-sign cycle", () => {
  it("the FULL amendment cycle: in-force lock → second ARD unlocks editing → redline stales → re-sign window → activation supersedes cycle 1", async () => {
    const { t, deadlines } = await boot();
    const ard = t.client<ArdRouter>("iep-meeting", casey);
    const iepCasey = t.client<IepRouter>("iep", casey);
    try {
      const iepId = (await iepCasey.create.mutate({ matterId: M, title: "Quinn's IEP" })).id;
      const ard1 = await adjournNewArd(t);
      // The §300.300 sign-and-return clock armed WITH the adjournment…
      expect(deadlines.listForTargets([ard1]).find((d) => d.clockId === "parent_response")).toMatchObject({
        satisfiedAt: null,
        notice: { visibility: "family", title: "IEP response overdue" },
      });
      // …and satisfied by the PARENT's signature (their response), not the staff's.
      await sign(t, pat, iepId, "parent");
      expect(deadlines.listForTargets([ard1]).find((d) => d.clockId === "parent_response")?.satisfiedAt).not.toBeNull();
      await sign(t, avery, iepId, "lea_representative");
      const active1 = await sign(t, sam, iepId, "special_ed_teacher");
      expect(active1.state).toBe("active");

      // IN FORCE + no open cycle → locked with the amendment-pointing message.
      await expect(iepCasey.updateSections.mutate({ iepId, sections: { services: "more" } })).rejects.toMatchObject({
        data: { code: "CONFLICT" },
      });

      // The amendment meeting: a SECOND cycle unlocks pre-adjournment editing.
      const a2 = await ard.createArd.mutate({ matterId: M, requiredRoles: [...ROLES] });
      const redlined = await iepCasey.updateSections.mutate({ iepId, sections: { services: "speech 2×/week" } });
      // The redline marked every cycle-1 signature STALE (derived, never mutated).
      expect(redlined.signatures.every((s) => s.stale)).toBe(true);
      expect(redlined.allSigned).toBe(false);

      // Adjourn cycle 2 → the re-sign window opens; the doc re-shares.
      await ard.sendNotice.mutate({ workflowId: a2.id });
      for (const role of ROLES) {
        await ard.recordAttendance.mutate({
          workflowId: a2.id,
          participant: { personId: PERSON_BY_ROLE[role]!, requiredRole: role, attendedAt: "2026-06-12T15:00:00.000Z" },
        });
      }
      await ard.conveneMeeting.mutate({ workflowId: a2.id });
      await ard.consensusReached.mutate({ workflowId: a2.id });
      await ard.signAgreement.mutate({ workflowId: a2.id });
      const window2 = await iepCasey.getIep.query({ iepId });
      expect(window2.state).toBe("pending_signatures"); // re-shared (stay-put rides on ARD1 staying active)
      expect(window2.signingOpen).toBe(true);
      // Cycle 2 has its OWN sign-and-return clock.
      expect(deadlines.listForTargets([a2.id]).find((d) => d.clockId === "parent_response")?.satisfiedAt).toBeNull();

      // Everyone re-signs (stale slots are lawfully signable in the new window).
      await sign(t, pat, iepId, "parent");
      await sign(t, avery, iepId, "lea_representative");
      const active2 = await sign(t, sam, iepId, "special_ed_teacher");

      // The amended IEP is in force; every signature covers the new head.
      expect(active2.state).toBe("active");
      expect(active2.allSigned).toBe(true);
      expect(active2.signatures.every((s) => !s.stale)).toBe(true);
      // Cycle 2 went active; cycle 1 was AUTO-SUPERSEDED (machine + row + clock).
      expect((await ard.getArd.query({ workflowId: a2.id })).state).toBe("active");
      expect((await ard.getArd.query({ workflowId: ard1 })).state).toBe("superseded");
      expect(deadlines.listForTargets([ard1]).find((d) => d.clockId === "annual_review")?.satisfiedAt).not.toBeNull();
      expect(deadlines.listForTargets([a2.id]).find((d) => d.clockId === "annual_review")?.satisfiedAt).toBeNull();
      // The acts record shows BOTH signing rounds — history never rewrote.
      const events = await t.client<IepRouter>("iep", casey).getIep.query({ iepId });
      expect(events.signatures).toHaveLength(3);
    } finally {
      await t.stop();
    }
  });

  it("parent DECLINES the first cycle → document + ARD land in rejected; readiness reads 'The family declined'", async () => {
    const { t } = await boot();
    const ard = t.client<ArdRouter>("iep-meeting", casey);
    const iepCasey = t.client<IepRouter>("iep", casey);
    try {
      const iepId = (await iepCasey.create.mutate({ matterId: M, title: "Quinn's IEP" })).id;
      const ard1 = await adjournNewArd(t);
      // The parent's response lands FIRST (a decline IS a response) — no
      // completion yet: the roster isn't full.
      const afterDecline = await sign(t, pat, iepId, "parent", "disagree");
      expect(afterDecline.state).toBe("pending_signatures");
      await sign(t, avery, iepId, "lea_representative");
      const done = await sign(t, sam, iepId, "special_ed_teacher");

      // The roster is complete but the OUTCOME is the parent's posture.
      expect(done.allSigned).toBe(true); // every slot validly signed…
      expect(done.state).toBe("rejected"); // …but nothing from this cycle binds
      expect((await ard.getArd.query({ workflowId: ard1 })).state).toBe("rejected");
      // Readiness: a complete-but-declined roster does NOT satisfy the gate.
      const sigGate = done.readiness.gates.find((g) => g.id === "signatures");
      expect(sigGate).toMatchObject({ satisfied: false, detail: "The family declined" });
      // …and the meeting gate points at the remedy (a new cycle).
      expect(done.readiness.gates.find((g) => g.id === "meeting")).toMatchObject({
        satisfied: false,
        detail: "The family declined — a new meeting is needed",
      });
      expect(done.readiness.ready).toBe(false);
      // The FAMILY keeps reading the record of what they declined (post-share).
      expect((await t.client<IepRouter>("iep", pat).getIep.query({ iepId })).state).toBe("rejected");
    } finally {
      await t.stop();
    }
  });

  it("parent declines an AMENDMENT → stay-put: the document returns to active; cycle 1 stays operative", async () => {
    const { t, deadlines } = await boot();
    const ard = t.client<ArdRouter>("iep-meeting", casey);
    const iepCasey = t.client<IepRouter>("iep", casey);
    try {
      const iepId = (await iepCasey.create.mutate({ matterId: M, title: "Quinn's IEP" })).id;
      const ard1 = await adjournNewArd(t);
      await sign(t, pat, iepId, "parent");
      await sign(t, avery, iepId, "lea_representative");
      await sign(t, sam, iepId, "special_ed_teacher");

      // The amendment cycle: redline + new window.
      const a2 = await ard.createArd.mutate({ matterId: M, requiredRoles: [...ROLES] });
      await iepCasey.updateSections.mutate({ iepId, sections: { services: "cut to 1×/week" } });
      await ard.sendNotice.mutate({ workflowId: a2.id });
      for (const role of ROLES) {
        await ard.recordAttendance.mutate({
          workflowId: a2.id,
          participant: { personId: PERSON_BY_ROLE[role]!, requiredRole: role, attendedAt: "2026-06-12T15:00:00.000Z" },
        });
      }
      await ard.conveneMeeting.mutate({ workflowId: a2.id });
      await ard.consensusReached.mutate({ workflowId: a2.id });
      await ard.signAgreement.mutate({ workflowId: a2.id });

      // The family declines the AMENDED plan; staff complete the roster.
      await sign(t, pat, iepId, "parent", "disagree");
      await sign(t, avery, iepId, "lea_representative");
      const done = await sign(t, sam, iepId, "special_ed_teacher");

      // STAY-PUT: the document returns to "active" (the cycle-1 version remains
      // in force); the amendment's ARD is rejected; cycle 1 was NOT superseded.
      expect(done.state).toBe("active");
      expect((await ard.getArd.query({ workflowId: a2.id })).state).toBe("rejected");
      expect((await ard.getArd.query({ workflowId: ard1 })).state).toBe("active");
      // Cycle 1's annual-review clock is STILL the live one (no sibling retirement
      // from a non-operative exit).
      expect(deadlines.listForTargets([ard1]).find((d) => d.clockId === "annual_review")?.satisfiedAt).toBeNull();
    } finally {
      await t.stop();
    }
  });

  it("TWO GUARDIANS: any declining parent blocks — one agree + one disagree → rejected (aggregation, not .find order)", async () => {
    const { t } = await boot();
    const ard = t.client<ArdRouter>("iep-meeting", casey);
    const iepCasey = t.client<IepRouter>("iep", casey);
    try {
      const iepId = (await iepCasey.create.mutate({ matterId: M, title: "Quinn's IEP" })).id;
      const a = await ard.createArd.mutate({ matterId: M, requiredRoles: [...ROLES] });
      await ard.sendNotice.mutate({ workflowId: a.id });
      // BOTH guardians attend as parent-role participants → two parent slots.
      for (const [person, role] of [["pat", "parent"], ["pat2", "parent"], ["avery", "lea_representative"], ["sam", "special_ed_teacher"]] as const) {
        await ard.recordAttendance.mutate({ workflowId: a.id, participant: { personId: person, requiredRole: role, attendedAt: "2026-06-10T15:00:00.000Z" } });
      }
      await ard.conveneMeeting.mutate({ workflowId: a.id });
      await ard.consensusReached.mutate({ workflowId: a.id });
      await ard.signAgreement.mutate({ workflowId: a.id });

      // The DECLINING guardian signs early; the AGREEING one signs LAST — if the
      // outcome read any single parent slot (or the last signer), this would
      // wrongly activate. §300.300: any declining parent blocks.
      await sign(t, pat2, iepId, "parent", "disagree");
      await sign(t, avery, iepId, "lea_representative");
      await sign(t, sam, iepId, "special_ed_teacher");
      const done = await sign(t, pat, iepId, "parent", "agree");
      expect(done.state).toBe("rejected");
      expect((await ard.getArd.query({ workflowId: a.id })).state).toBe("rejected");
      expect(done.readiness.gates.find((g) => g.id === "signatures")).toMatchObject({ satisfied: false, detail: "The family declined" });
    } finally {
      await t.stop();
    }
  });

  it("an ARD cannot be created WITHOUT a parent on the required roster (§300.321(a)(1) — no fabricated consent)", async () => {
    const { t } = await boot();
    try {
      await expect(
        t.client<ArdRouter>("iep-meeting", casey).createArd.mutate({ matterId: M, requiredRoles: ["lea_representative", "special_ed_teacher"] }),
      ).rejects.toMatchObject({ data: { code: "BAD_REQUEST" } });
    } finally {
      await t.stop();
    }
  });

  it("readiness fails closed when the roster has NO parent slot (legacy/direct data)", async () => {
    const { t, docs } = await boot();
    const iepCasey = t.client<IepRouter>("iep", casey);
    try {
      const iepId = (await iepCasey.create.mutate({ matterId: M, title: "Quinn's IEP" })).id;
      // Slots written outside the router path (the guard there can't help).
      docs.createSignatureRequirement({ documentId: iepId, partyId: "casey", role: "case_manager" });
      docs.signDocument({ documentId: iepId, partyId: "casey", role: "case_manager", posture: "agree" });
      const view = await iepCasey.getIep.query({ iepId });
      // Every slot signed — but no parent slot exists, so the gate stays closed.
      expect(view.readiness.gates.find((g) => g.id === "signatures")).toMatchObject({
        satisfied: false,
        detail: "A parent signature is required",
      });
      expect(view.readiness.ready).toBe(false);
    } finally {
      await t.stop();
    }
  });

  it("ONE open signing window per matter: a second ARD cannot adjourn while one is collecting", async () => {
    const { t } = await boot();
    const ard = t.client<ArdRouter>("iep-meeting", casey);
    const iepCasey = t.client<IepRouter>("iep", casey);
    try {
      await iepCasey.create.mutate({ matterId: M, title: "Quinn's IEP" });
      await adjournNewArd(t); // window 1 open
      const b = await ard.createArd.mutate({ matterId: M, requiredRoles: [...ROLES] });
      await ard.sendNotice.mutate({ workflowId: b.id });
      for (const role of ROLES) {
        await ard.recordAttendance.mutate({ workflowId: b.id, participant: { personId: PERSON_BY_ROLE[role]!, requiredRole: role, attendedAt: "2026-06-10T15:00:00.000Z" } });
      }
      await ard.conveneMeeting.mutate({ workflowId: b.id });
      await ard.consensusReached.mutate({ workflowId: b.id });
      await expect(ard.signAgreement.mutate({ workflowId: b.id })).rejects.toMatchObject({ data: { code: "CONFLICT" } });
    } finally {
      await t.stop();
    }
  });

  it("parent signs agree_with_exceptions → active_with_exceptions (document + ARD), and the report is READY", async () => {
    const { t, deadlines } = await boot();
    const ard = t.client<ArdRouter>("iep-meeting", casey);
    const iepCasey = t.client<IepRouter>("iep", casey);
    try {
      const iepId = (await iepCasey.create.mutate({ matterId: M, title: "Quinn's IEP" })).id;
      const ard1 = await adjournNewArd(t);
      await sign(t, pat, iepId, "parent", "agree_with_exceptions");
      await sign(t, avery, iepId, "lea_representative");
      const done = await sign(t, sam, iepId, "special_ed_teacher");

      // §300.300 partial consent is a STATE: the accepted portions start now.
      expect(done.state).toBe("active_with_exceptions");
      expect((await ard.getArd.query({ workflowId: ard1 })).state).toBe("active_with_exceptions");
      // Operative → the annual-review clock arms exactly as for full agreement.
      expect(deadlines.listForTargets([ard1]).find((d) => d.clockId === "annual_review")?.satisfiedAt).toBeNull();
      // The report is READY — a partially-accepted IEP is in effect.
      expect(done.readiness.ready).toBe(true);
      expect(done.readiness.gates.find((g) => g.id === "meeting")?.detail).toBe("Completed — with noted exceptions");
      // The family reads the partially-accepted plan (post-share).
      expect((await t.client<IepRouter>("iep", pat).getIep.query({ iepId })).state).toBe("active_with_exceptions");
    } finally {
      await t.stop();
    }
  });
});
