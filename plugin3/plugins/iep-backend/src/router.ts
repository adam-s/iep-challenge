/**
 * The iep tRPC router — the IEP document + §300.321(a)(4) signing. The IEP has no
 * machine; its lifecycle tracks the paired ARD:
 *   - createIep / updateSections: edit the body while a meeting cycle is
 *     pre-adjournment (locked while signing; an in-force IEP unlocks only when a
 *     new cycle — the amendment meeting — is open, and edits mark prior
 *     signatures stale rather than rewriting them);
 *   - signAsRole: a participant signs THEIR slot (kind↔role gate) while the ARD is
 *     adjourned_recording; on the LAST signature the PARENT's posture picks the
 *     §300.300 outcome (active / active_with_exceptions / rejected — stay-put on
 *     an amendment cycle) and the ARD advances via the exported
 *     completeArdSignatures (iep depends on iep-meeting, breaking the old cycle).
 *
 * completeArdSignatures opens its own transaction; better-sqlite3 forbids nested
 * transactions, so the sign + completion run as separate atomic writes. The
 * completion is idempotent (signatures_complete is a no-op once the ARD is active),
 * so a retry after the last sign is safe.
 */
import { randomUUID } from "node:crypto";
import {
  protectedProcedure,
  router,
  TRPCError,
  type AccessControlService,
  type AuditorService,
  type DeadlinesService,
  type DrizzleClient,
  type Policy,
  type Principal,
} from "@keystone/backend-plugin-api";
import { FlowStore } from "@keystone/state-machine";
import type { WorkflowService } from "@keystone/plugin-workflow-backend";
import type { Workflow } from "@keystone/plugin-workflow-common";
import type { DocumentService } from "@keystone/plugin-document-backend";
import type { DirectoryService } from "@keystone/plugin-directory-backend";
import { documentReadPolicy } from "@keystone/plugin-document-common";
import { completeArdSignatures, type SignaturesOutcome } from "@keystone/plugin-iep-meeting-backend";
import { ARD_WORKFLOW_TYPE, isOperativeArdState, PARENT_RESPONSE_CLOCK } from "@keystone/plugin-iep-meeting-common";
import {
  PROGRESS_CHANNEL,
  PROGRESS_DOC_TYPE,
  PROGRESS_INTERVAL_DAYS,
  PROGRESS_NOTICE,
  PROGRESS_TOPIC,
  progressClockId,
} from "@keystone/plugin-progress-common";
import { CONSENT_WORKFLOW_TYPE } from "@keystone/plugin-consent-common";
import { EVALUATION_WORKFLOW_TYPE } from "@keystone/plugin-evaluation-common";
import { ELIGIBILITY_WORKFLOW_TYPE } from "@keystone/plugin-eligibility-common";
import {
  CreateIepInput,
  IEP_DOC_TYPE,
  IepIdInput,
  iepCreatePolicy,
  iepSignAsRolePolicy,
  iepUpdateSectionsPolicy,
  RevokeSignatureInput,
  SignAsRoleInput,
  UpdateSectionsInput,
  type IepView,
  type ReadinessGate,
  type ReadinessReport,
} from "@keystone/plugin-iep-common";

export interface IepRouterDeps {
  readonly db: DrizzleClient;
  readonly documents: DocumentService;
  readonly workflows: WorkflowService;
  readonly directory: DirectoryService;
  readonly accessControl: AccessControlService;
  readonly auditor: AuditorService;
  readonly deadlines: DeadlinesService;
  /**
   * Freeze the executed instrument on completion (P7a) — wired by the plugin
   * with the files store + renderer. Optional and best-effort: activation is
   * the legal act; the artifact is derivative.
   */
  readonly finalizeArtifact?: (iepId: string, principalId: string, outcome: SignaturesOutcome) => void;
  readonly onChanged?: () => void;
}

/** Humanize a machine state for a gate detail ("reed_in_progress" → "reed in progress"). */
const human = (state: string): string => state.replace(/_/g, " ");

/** The latest workflow of a type — "the matter's CURRENT consent/evaluation/…".
 *  Tie-break by id: same-millisecond updates must not flip the gate run-to-run. */
const latestOf = (workflows: readonly Workflow[], type: string): Workflow | undefined =>
  [...workflows.filter((w) => w.type === type)].sort(
    (a, b) => b.updatedAt.localeCompare(a.updatedAt) || b.id.localeCompare(a.id),
  )[0];

/** Plain-language gate details per stage state (fallback: the humanized state). */
const CONSENT_DETAIL: Readonly<Record<string, string>> = {
  requested: "Awaiting the family's response",
  granted: "Granted",
  refused: "Refused",
  revoked: "Revoked",
};
const EVALUATION_DETAIL: Readonly<Record<string, string>> = {
  proposed: "Proposed",
  reed_in_progress: "Reviewing existing data",
  consent_pending: "Awaiting consent to evaluate",
  testing: "Testing under way",
  report_ready: "Report ready",
  eligibility_handoff: "Completed",
  no_additional_data_needed: "No additional data needed",
  consent_refused: "Consent refused",
  withdrawn: "Withdrawn",
};
const ELIGIBILITY_DETAIL: Readonly<Record<string, string>> = {
  pending: "Pending",
  in_meeting: "Meeting in progress",
  eligible: "Eligible",
  not_eligible: "Determined not eligible",
  withdrawn: "Withdrawn",
};
const MEETING_DETAIL: Readonly<Record<string, string>> = {
  proposed: "Proposed",
  notice_pending: "Notice pending",
  in_meeting: "In session",
  reconciled: "Reconciled — adjournment next",
  recess_pending: "In recess",
  adjourned_recording: "Adjourned — signing open",
  active: "Completed",
  active_with_exceptions: "Completed — with noted exceptions",
  rejected: "The family declined — a new meeting is needed",
  forced_implementation: "Proceeding without full agreement",
};
/** Evaluation states that satisfy the gate (the pipeline produced its outcome). */
const EVALUATION_DONE = new Set(["report_ready", "eligibility_handoff", "no_additional_data_needed"]);

export function createIepRouter(deps: IepRouterDeps) {
  const enforce = (policy: Policy, target: Readonly<Record<string, unknown>>, principal: Principal): void => {
    const decision = deps.accessControl.canPerform(policy, target, principal, deps.directory.edgesForSubject(principal.id));
    if (!decision.allowed) throw new TRPCError({ code: "FORBIDDEN", message: decision.reason ?? "denied" });
  };

  const requireIep = (iepId: string) => {
    const doc = deps.documents.getDocument(iepId);
    if (doc === undefined || doc.type !== IEP_DOC_TYPE) {
      throw new TRPCError({ code: "NOT_FOUND", message: `IEP "${iepId}" not found` });
    }
    return doc;
  };

  /**
   * All the matter's ARDs — the IEP's lifecycle authority. The gates key off
   * ARD STATES (not "the newest"), so they're independent of row ordering
   * (listWorkflowsForMatter has no ORDER BY) and of same-millisecond creation:
   *   - editable: locked if ANY ARD is adjourned_recording or active;
   *   - signable: the ARD currently in adjourned_recording.
   */
  const ardsForMatter = (matterId: string): readonly Workflow[] =>
    deps.workflows.listWorkflowsForMatter(matterId).filter((w) => w.type === ARD_WORKFLOW_TYPE);

  /**
   * The gate checklist — "what must happen for this IEP to take effect",
   * derived from the SAME facts the mutations gate on (workflow states, the
   * signature roster, the version history), ordered as the lifecycle runs:
   * consent → evaluation → eligibility → meeting → signatures. Stage gates
   * appear only when that workflow exists on the matter; the meeting +
   * signature gates are structural (an IEP cannot take effect without them).
   * signAsRole's signing-window guard is this meeting gate — one derivation,
   * so the checklist can never say "ready" while the mutation would 409.
   */
  const readinessOf = (
    matterWorkflows: readonly Workflow[],
    sigs: ReturnType<DocumentService["listSignaturesForDocument"]>,
  ): ReadinessReport => {
    const gates: ReadinessGate[] = [];

    const consent = latestOf(matterWorkflows, CONSENT_WORKFLOW_TYPE);
    if (consent !== undefined) {
      gates.push({
        id: "consent",
        label: "Consent",
        satisfied: consent.state === "granted",
        detail: CONSENT_DETAIL[consent.state] ?? human(consent.state),
      });
    }
    const evaluation = latestOf(matterWorkflows, EVALUATION_WORKFLOW_TYPE);
    if (evaluation !== undefined) {
      gates.push({
        id: "evaluation",
        label: "Evaluation",
        satisfied: EVALUATION_DONE.has(evaluation.state),
        detail: EVALUATION_DETAIL[evaluation.state] ?? human(evaluation.state),
      });
    }
    const eligibility = latestOf(matterWorkflows, ELIGIBILITY_WORKFLOW_TYPE);
    if (eligibility !== undefined) {
      gates.push({
        id: "eligibility",
        label: "Eligibility",
        satisfied: eligibility.state === "eligible",
        detail: ELIGIBILITY_DETAIL[eligibility.state] ?? human(eligibility.state),
      });
    }

    // The meeting gate — the signing window IS the ARD (signAsRole's guard).
    // A rejected cycle does NOT satisfy it (a new meeting is needed), but a
    // prior operative cycle on the matter still does (the stay-put case).
    const ards = matterWorkflows.filter((w) => w.type === ARD_WORKFLOW_TYPE);
    const meetingDone = ards.some((a) => a.state === "adjourned_recording" || isOperativeArdState(a.state));
    const headArd =
      ards.find((a) => a.state === "adjourned_recording") ?? ards.find((a) => isOperativeArdState(a.state)) ?? ards[ards.length - 1];
    gates.push({
      id: "meeting",
      label: "IEP meeting",
      satisfied: meetingDone,
      detail: headArd === undefined ? "Not scheduled yet" : (MEETING_DETAIL[headArd.state] ?? human(headArd.state)),
    });

    // The signature gate — every provisioned slot signed, none covering a
    // superseded version (the acts-derived `stale` flag — the act no longer
    // binds), at least one PARENT slot on the roster (no parent response can
    // ever be defaulted — §300.300 consent is never fabricated), and the parent
    // did NOT decline (a current disagree signature is a complete roster that
    // still blocks taking effect). Same derivation signAsRole's completion uses.
    const signed = sigs.filter((s) => s.signedAt !== null);
    const stale = signed.filter((s) => s.stale);
    const hasParentSlot = sigs.some((s) => s.role === "parent");
    const parentDeclined = sigs.some((s) => s.role === "parent" && s.signedAt !== null && !s.stale && s.posture === "disagree");
    const signaturesSatisfied = sigs.length > 0 && hasParentSlot && signed.length === sigs.length && stale.length === 0 && !parentDeclined;
    gates.push({
      id: "signatures",
      label: "Signatures",
      satisfied: signaturesSatisfied,
      detail:
        sigs.length === 0
          ? "Signature slots open when the meeting adjourns"
          : !hasParentSlot
            ? "A parent signature is required"
            : stale.length > 0
              ? `${stale.length} signature${stale.length > 1 ? "s" : ""} cover an earlier version — signing again is needed`
              : parentDeclined
                ? "The family declined"
                : `${signed.length} of ${sigs.length} signed`,
    });

    return { ready: gates.every((g) => g.satisfied), gates };
  };

  const view = (iepId: string): IepView => {
    const doc = requireIep(iepId);
    const sigs = deps.documents.listSignaturesForDocument(iepId);
    const matterWorkflows = deps.workflows.listWorkflowsForMatter(doc.matterId);
    return {
      id: doc.id,
      matterId: doc.matterId,
      state: doc.state,
      title: doc.title,
      sections: (doc.profile["body"] as Readonly<Record<string, unknown>> | undefined) ?? {},
      signatures: sigs.map((s) => ({ partyId: s.partyId, role: s.role, signedAt: s.signedAt, posture: s.posture, signedVersionN: s.signedVersionN, stale: s.stale, revokedAt: s.revokedAt })),
      // The matter team (directory edges) — the conversation roster, independent of
      // who must sign. Signing status is overlaid on these in the UI.
      collaborators: deps.directory.edgesForObject(doc.matterId).map((e) => ({ personId: e.subject, predicate: e.predicate })),
      // VALIDLY signed: a stale act (covers a superseded version) doesn't count.
      allSigned: sigs.length > 0 && sigs.every((s) => s.signedAt !== null && !s.stale),
      signingOpen: matterWorkflows.some((w) => w.type === ARD_WORKFLOW_TYPE && w.state === "adjourned_recording"),
      readiness: readinessOf(matterWorkflows, sigs),
    };
  };

  return router({
    getIep: protectedProcedure.input(IepIdInput).query(({ ctx, input }): IepView => {
      const doc = requireIep(input.iepId);
      const decision = deps.accessControl.canPerform(
        documentReadPolicy,
        { authorPartyId: doc.authorPartyId, matterId: doc.matterId, state: doc.state },
        ctx.principal,
        deps.directory.edgesForSubject(ctx.principal.id),
      );
      if (!decision.allowed) throw new TRPCError({ code: "FORBIDDEN", message: decision.reason ?? "denied" });
      return view(input.iepId);
    }),

    create: protectedProcedure.input(CreateIepInput).mutation(({ ctx, input }): IepView => {
      enforce(iepCreatePolicy, { matterId: input.matterId }, ctx.principal);
      const id = randomUUID();
      return deps.db.transaction((): IepView => {
        const created = deps.documents.createDocument({
          id,
          matterId: input.matterId,
          type: IEP_DOC_TYPE,
          title: input.title,
          state: "draft",
          source: "composer",
          authorPartyId: ctx.principal.id,
          profile: { body: {} },
        });
        // The first content version — v1 of the append-only history ("Created").
        deps.documents.addVersion({
          documentId: id,
          snapshot: { title: created.title, profile: created.profile },
          changeSummary: "Created",
          createdByPartyId: ctx.principal.id,
        });
        deps.auditor.emit({ channel: "iep", action: "created", principalId: ctx.principal.id, targetId: id });
        return view(id);
      });
    }),

    updateSections: protectedProcedure.input(UpdateSectionsInput).mutation(({ ctx, input }): IepView => {
      const doc = requireIep(input.iepId);
      enforce(iepUpdateSectionsPolicy, { matterId: doc.matterId }, ctx.principal);
      const ards = ardsForMatter(doc.matterId);
      // Never edit what is being SIGNED — the family must sign what they read.
      if (ards.some((a) => a.state === "adjourned_recording")) {
        throw new TRPCError({ code: "CONFLICT", message: "IEP is locked — signatures are being collected" });
      }
      // An IN-FORCE IEP is locked UNLESS a new meeting cycle is open (the
      // amendment path): pre-adjournment edits are the amendment's redline —
      // each one versions the document and marks prior signatures STALE (the
      // derived flag), never rewriting them. Stay-put: the prior signed
      // version remains in force until the new cycle completes.
      const cycleOpen = ards.some((a) =>
        a.state === "proposed" || a.state === "notice_pending" || a.state === "in_meeting" || a.state === "reconciled" || a.state === "recess_pending",
      );
      if (ards.some((a) => isOperativeArdState(a.state)) && !cycleOpen) {
        throw new TRPCError({ code: "CONFLICT", message: "IEP is in force — open an amendment meeting to change it" });
      }
      return deps.db.transaction((): IepView => {
        const body = { ...((doc.profile["body"] as Record<string, unknown> | undefined) ?? {}), ...input.sections };
        const profile = { ...doc.profile, body };
        deps.documents.updateDocumentProfile(input.iepId, profile);
        // Record the new content as a version — a "commit" on the IEP's body.
        deps.documents.addVersion({
          documentId: input.iepId,
          snapshot: { title: doc.title, profile },
          changeSummary: "Updated sections",
          createdByPartyId: ctx.principal.id,
        });
        deps.auditor.emit({ channel: "iep", action: "sections_updated", principalId: ctx.principal.id, targetId: input.iepId });
        return view(input.iepId);
      });
    }),

    signAsRole: protectedProcedure.input(SignAsRoleInput).mutation(({ ctx, input }): IepView => {
      const doc = requireIep(input.iepId);
      // kind↔role + matter-access gate (the router signs the caller's OWN slot).
      enforce(iepSignAsRolePolicy, { matterId: doc.matterId, role: input.role }, ctx.principal);
      // Signable only while an ARD is in its signature-collection window.
      const ard = ardsForMatter(doc.matterId).find((a) => a.state === "adjourned_recording");
      if (ard === undefined) {
        throw new TRPCError({ code: "CONFLICT", message: "IEP is not in a signing window (no adjourned ARD)" });
      }
      // Sign the caller's OWN slot (one-shot). undefined = no such slot for this
      // (party, role) or already signed. Act + audit + clock are ONE transaction.
      deps.db.transaction(() => {
        const signed = deps.documents.signDocument({
          documentId: input.iepId,
          partyId: ctx.principal.id,
          role: input.role,
          posture: input.posture,
          ...(input.signatureBlob !== undefined ? { signatureBlob: input.signatureBlob } : {}),
        });
        if (signed === undefined) {
          throw new TRPCError({ code: "CONFLICT", message: "no signable slot for you in that role (already validly signed, or not provisioned)" });
        }
        deps.auditor.emit({ channel: "iep", action: "signed", principalId: ctx.principal.id, targetId: input.iepId, payload: { role: input.role, posture: input.posture } });
        // The parent's signature IS the §300.300 response — ANY posture (a
        // decline included) satisfies the 30-day sign-and-return clock.
        if (input.role === "parent") {
          deps.deadlines.satisfy(ard.id, PARENT_RESPONSE_CLOCK);
        }
      });

      // On the LAST signature, finalize. The §300.300 OUTCOME is the PARENT's
      // posture (staff postures are recorded dissent, never a veto):
      //   agree                 → active
      //   agree_with_exceptions → active_with_exceptions (accepted parts start now)
      //   disagree              → rejected — except on an AMENDMENT cycle (a prior
      //     operative ARD exists): stay-put — the previously signed version stays
      //     in force, so the DOCUMENT returns to "active" while the new cycle's
      //     ARD lands in "rejected".
      // Doc-state and ARD advance are SEPARATE writes (better-sqlite3 forbids
      // nesting, and completeArdSignatures opens its own transaction). Doc goes
      // FIRST deliberately: if the two are interrupted between, the family-facing
      // FERPA side (a fully-signed IEP they can read) is the safe one to land;
      // the ARD lagging in adjourned_recording is internal bookkeeping. Both are
      // idempotent (the completion event is a CONFLICT no-op once the ARD left
      // the signing window).
      const sigs = deps.documents.listSignaturesForDocument(input.iepId);
      // FAIL-CLOSED on the parent response: completion requires at least one
      // parent slot (createArd also enforces a parent on the roster — this is
      // the defense-in-depth half). A roster with no parent slot can NEVER
      // produce an operative outcome: that would fabricate §300.300 consent.
      const parentSlots = sigs.filter((s) => s.role === "parent");
      if (sigs.length > 0 && parentSlots.length > 0 && sigs.every((s) => s.signedAt !== null && !s.stale)) {
        // The outcome aggregates ALL parent slots (two-guardian matters): ANY
        // declining parent blocks; any exceptions short of a decline partials.
        const postures = parentSlots.map((s) => s.posture);
        const outcome: SignaturesOutcome = postures.includes("disagree")
          ? "disagree"
          : postures.includes("agree_with_exceptions")
            ? "agree_with_exceptions"
            : "agree";
        const priorOperative = ardsForMatter(doc.matterId).some((a) => a.id !== ard.id && isOperativeArdState(a.state));
        const docState =
          outcome === "agree" ? "active" : outcome === "agree_with_exceptions" ? "active_with_exceptions" : priorOperative ? "active" : "rejected";
        deps.documents.updateDocumentState(input.iepId, docState);
        try {
          completeArdSignatures(
            { db: deps.db, flowStore: new FlowStore(deps.db), workflows: deps.workflows, auditor: deps.auditor, deadlines: deps.deadlines },
            ard.id,
            ctx.principal.id,
            outcome,
          );
        } catch (e) {
          // A racing last-signer already closed the window — that CONFLICT is the
          // documented idempotent no-op; THIS signer's act committed fine and the
          // final state is consistent, so don't surface a spurious error.
          if (!(e instanceof TRPCError && e.code === "CONFLICT")) throw e;
        }
        // FINALIZE-ON-EXECUTION (P7a): freeze the print-faithful instrument the
        // team just signed — the artifact the district prints/mails and the
        // family downloads ("what we signed", not a live view that an amendment
        // later mutates). Best-effort by design: the ACTIVATION is the legal
        // act and has committed; an artifact render bug must never undo it.
        try {
          deps.finalizeArtifact?.(input.iepId, ctx.principal.id, outcome);
        } catch {
          // committed; the artifact is derivative (re-renderable from the version record)
        }
        // PROGRESS REPORTING (P7b, §300.320(a)(3)): an IEP taking effect is what
        // starts the reporting obligation — arm the NEXT period's clock at
        // activation. The chain continues in progress.send (satisfy N, arm N+1);
        // re-activation on an amendment cycle re-arms the pending clock (arm()
        // updates only PENDING rows — satisfied/fired cycles are history).
        if (docState === "active" || docState === "active_with_exceptions") {
          const sentReports = deps.documents
            .listDocumentsForMatter(doc.matterId)
            .filter((d) => d.type === PROGRESS_DOC_TYPE && d.state === "sent").length;
          deps.deadlines.arm({
            targetId: doc.matterId,
            clockId: progressClockId(sentReports + 1),
            channel: PROGRESS_CHANNEL,
            dueAt: new Date(Date.now() + PROGRESS_INTERVAL_DAYS * 24 * 60 * 60 * 1000).toISOString(),
            topic: PROGRESS_TOPIC,
            notice: PROGRESS_NOTICE,
          });
        }
      }
      try {
        deps.onChanged?.();
      } catch {
        // committed; realtime is fire-and-forget
      }
      return view(input.iepId);
    }),

    /**
     * Revoke the caller's OWN current signature — ONLY while the signing
     * window is open (the same adjourned-ARD window signing uses). Changing
     * your mind mid-window is legitimate; once the outcome stamped (the IEP
     * went active / active_with_exceptions / rejected) the record of the
     * executed document is SEALED — deleting a signature from an in-force IEP
     * would strand it (in effect, yet "unsigned", with no window to re-sign).
     * The post-execution remedies are different acts entirely: an amendment
     * (§300.324 — new version, new signatures) or, for a parent, revoking
     * CONSENT through the consent flow (§300.300(b)(4) — prospective, never
     * an erasure). APPEND-only: the prior signed act stays in the record; the
     * slot reads open again; readiness/allSigned recompute immediately.
     */
    revokeSignature: protectedProcedure.input(RevokeSignatureInput).mutation(({ ctx, input }): IepView => {
      const doc = requireIep(input.iepId);
      enforce(iepSignAsRolePolicy, { matterId: doc.matterId, role: input.role }, ctx.principal);
      if (!ardsForMatter(doc.matterId).some((a) => a.state === "adjourned_recording")) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "the signing window is closed — an executed IEP's signature record is sealed; propose an amendment instead",
        });
      }
      return deps.db.transaction((): IepView => {
        const revoked = deps.documents.revokeSignature({ documentId: input.iepId, partyId: ctx.principal.id, role: input.role });
        if (revoked === undefined) {
          throw new TRPCError({ code: "CONFLICT", message: "no current signature of yours to revoke in that role" });
        }
        deps.auditor.emit({ channel: "iep", action: "signature_revoked", principalId: ctx.principal.id, targetId: input.iepId, payload: { role: input.role } });
        const v = view(input.iepId);
        try {
          deps.onChanged?.();
        } catch {
          // committed; realtime is fire-and-forget
        }
        return v;
      });
    }),
  });
}

export type IepRouter = ReturnType<typeof createIepRouter>;
