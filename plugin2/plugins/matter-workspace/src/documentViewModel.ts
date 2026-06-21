// documentView — the document detail page's business logic + non-UI state as a
// pure per-request selector (component-logic-separation.md). Runs the
// document.read gate (matter-scope + §300.503 draft-hide floor), resolves the
// selected version, pre-evaluates EVERY policy decision the surface depends on
// (PWN lifecycle gates, edit-IEP/notice/PWN affordances, send-notice, per-row
// IEP sign decisions, the workflow-derived state pill), and returns a
// render-ready DocumentVM. DocumentView renders it with no policy calls; the
// thin page renders the API-dependent leaves (breadcrumb, renderer body,
// IepSignaturePanel, CommentRail) from the VM's data + capability handles.

import {
  accessControlApiRef,
  identityApiRef,
  type AccessPrincipal,
  type CanResult,
} from "@plugin/core";
import {
  documentApiRef,
  profileRecipientIds,
  type AuditRecord,
  type Document as ApiDocument,
  type DocumentSignature,
  type DocumentVersion,
} from "@plugin/document";
import { matterApiRef } from "@plugin/matter";
import type { BadgeTone, PageRenderContext } from "@plugin/ui";
import { isIepEditable, isIepSignable } from "@plugin/plugin-iep";
import { workflowApiRef } from "@plugin/workflow";
import { evaluateSignDecisions } from "./IepSignaturePanel.js";
import type { PwnEventGate } from "./components/PwnTransitions.js";
import {
  getParty,
  type DocumentSource,
  type DocumentState,
  type DocumentSummary,
  type DocumentType,
  type Party,
  type PersonaKindForDisplay,
} from "./mockData.js";

const TYPE_LABEL_FALLBACK: Record<string, string> = {
  pwn: "Prior Written Notice",
  procedural_safeguards: "Notice of Procedural Safeguards",
  iep: "Individualized Education Program",
  consent_evaluation: "Consent — Evaluation",
  consent_placement: "Consent — IEP & Placement",
  consent_records_release: "Consent — Records Release",
  evaluation_report: "Evaluation Report",
  eligibility_determination: "Eligibility Determination",
  mdr: "Manifestation Determination Review",
  meeting_notes: "Meeting Notes",
  meeting_notice: "Meeting Notice",
  administrative_data: "Administrative Data Sheet",
  message: "Message",
  phone_log: "Phone Log",
  email: "Email",
  lesson: "Lesson",
  modified_lesson: "Modified Lesson",
  transition_plan: "Transition Plan",
};

const SOURCE_DISPLAY: Record<string, string> = {
  district: "District",
  state: "State",
  federal: "Federal",
  school: "School",
  parent: "Parent",
  publisher: "Publisher",
  ai_generated: "AI generated",
};

const STATE_PILL: Record<string, { tone: BadgeTone; label: string }> = {
  draft: { tone: "muted", label: "Draft" },
  in_review: { tone: "warn", label: "In review" },
  sent: { tone: "info", label: "Sent" },
  signed: { tone: "accent", label: "Signed" },
  finalized: { tone: "accent", label: "Final" },
  superseded: { tone: "muted", label: "Superseded" },
  voided: { tone: "muted", label: "Voided" },
  revoked: { tone: "muted", label: "Revoked" },
};

// IEP-specific state-pill mapping derived from the linked ARD workflow state,
// not doc.state. doc.state on IEP rows is unused today — the lifecycle truth
// lives in the ARD workflow. Each entry maps a state name to its human label +
// tone so the document header pill reflects the workflow's reality.
const IEP_ARD_STATE_PILL: Record<string, { tone: BadgeTone; label: string }> = {
  proposed: { tone: "muted", label: "Drafting" },
  notice_pending: { tone: "warn", label: "Notice sent" },
  in_meeting: { tone: "warn", label: "In meeting" },
  recess_pending: { tone: "warn", label: "Recessed" },
  reconciled: { tone: "info", label: "Awaiting signatures" },
  adjourned_recording: { tone: "info", label: "Collecting signatures" },
  active: { tone: "accent", label: "Active" },
  superseded: { tone: "muted", label: "Superseded" },
  forced_implementation: { tone: "warn", label: "Forced — finalizing" },
};

const PWN_EVENT_POLICIES: ReadonlyArray<{
  readonly event: PwnEventGate["event"];
  readonly policy: string;
  readonly denialCopy: string;
}> = [
  {
    event: "SEND",
    policy: "pwn.send",
    denialCopy:
      "Only the case manager assigned to this student can send this notice.",
  },
  {
    event: "ACKNOWLEDGE",
    policy: "pwn.acknowledge",
    denialCopy: "Only the recipient family can acknowledge this notice.",
  },
  {
    event: "OBJECT",
    policy: "pwn.object",
    denialCopy: "Only the recipient family can object to this notice.",
  },
  {
    event: "VOID",
    policy: "pwn.void",
    denialCopy: "Only the case manager can void this notice.",
  },
];

function toSummary(doc: ApiDocument): DocumentSummary {
  return {
    id: doc.id,
    matterId: doc.matterId,
    type: doc.type as DocumentType,
    title: doc.title,
    state: doc.state as DocumentState,
    source: doc.source as DocumentSource,
    authorPartyId: doc.authorPartyId,
    recipientPartyIds: profileRecipientIds(doc),
    updatedAt: doc.updatedAt,
    previewLine: doc.previewLine,
  };
}

type StatePill = { readonly tone: BadgeTone; readonly label: string };
type EditAct =
  | "iep.openComposer"
  | "meeting-notice.openComposer"
  | "pwn.openComposer";

export type DocumentVM =
  | { readonly kind: "not-found" }
  | {
      readonly kind: "ready";
      readonly matterId: string;
      readonly matterTitle: string;
      readonly docId: string;
      readonly docTitle: string;
      readonly docType: string;
      readonly typeLabel: string;
      readonly sourceLabel: string;
      readonly liveUpdatedAt: string;
      readonly personaKind: PersonaKindForDisplay | null;
      readonly viewer: AccessPrincipal;
      readonly pill?: StatePill;

      // The document to hand the renderer (live, or a version snapshot applied).
      readonly documentForRender: ApiDocument;
      readonly versions: readonly DocumentVersion[];
      readonly selectedVersion?: {
        readonly versionN: number;
        readonly createdAt: string;
      };

      // Metadata column.
      readonly author?: Party;
      readonly recipients: readonly Party[];
      readonly audit: readonly AuditRecord[];

      // Edit affordance (header action).
      readonly showEditButton: boolean;
      readonly editButtonLabel: string;
      readonly editAct: EditAct;
      readonly editHref: string;
      readonly showIepLockedHint: boolean;

      // PWN lifecycle card.
      readonly isPwn: boolean;
      readonly pwnGates: readonly PwnEventGate[];
      readonly summary: DocumentSummary;

      // Meeting-notice send card.
      readonly isMeetingNotice: boolean;
      readonly showSendNotice: boolean;

      // IEP signature panel.
      readonly showSignaturePanel: boolean;
      readonly iepSignatures: readonly DocumentSignature[];
      readonly iepSignDecisions: ReadonlyMap<string, CanResult>;
      readonly iepSignableNow: boolean;

      // Comment rail.
      readonly showCommentRail: boolean;
    };

export async function documentView(
  ctx: PageRenderContext,
): Promise<DocumentVM> {
  const matterId = ctx.params["matterId"] ?? "";
  const documentId = ctx.params["documentId"] ?? "";
  const docs = await ctx.getApi(documentApiRef);
  const matters = await ctx.getApi(matterApiRef);
  const matter = matters.getMatter(matterId);
  const apiDoc = docs.getDocument(documentId);
  if (
    matter === undefined ||
    apiDoc === undefined ||
    apiDoc.matterId !== matter.id
  ) {
    return { kind: "not-found" };
  }

  const identity = await ctx.getApi(identityApiRef);
  const persona = await identity.getActivePersona();
  const personaKind =
    persona !== undefined && persona !== null
      ? (persona.kind as PersonaKindForDisplay)
      : null;

  // Read gate — one policy call covers matter-scope AND the §300.503
  // draft-hide rule for family/student. Without it, a URL-typed
  // /matters/<otherKidsMatter>/documents/<docId> would render the full
  // document for any logged-in persona.
  if (persona === null || persona === undefined) return { kind: "not-found" };
  const accessControl = await ctx.getApi(accessControlApiRef);
  const viewer: AccessPrincipal = { personId: persona.id, kind: persona.kind };
  const readDecision = await accessControl.canRead(
    "document.read",
    {
      documentId,
      matterId,
      state: apiDoc.state,
      authorPartyId: apiDoc.authorPartyId,
    },
    viewer,
  );
  if (!readDecision.ok) return { kind: "not-found" };

  const versions = docs.listVersionsForDocument(apiDoc.id);
  const selectedVersionN = (() => {
    const raw = ctx.searchParams.get("version");
    if (raw === null) return undefined;
    const n = Number.parseInt(raw, 10);
    return Number.isFinite(n) ? n : undefined;
  })();
  const selectedVersion: DocumentVersion | undefined =
    selectedVersionN !== undefined
      ? versions.find((v) => v.versionN === selectedVersionN)
      : undefined;
  const isLive = selectedVersion === undefined;

  const typeDef = docs.getTypeDefinition(apiDoc.type);
  const typeLabel =
    typeDef?.label ?? TYPE_LABEL_FALLBACK[apiDoc.type] ?? apiDoc.type;

  const documentForRender: ApiDocument =
    selectedVersion !== undefined
      ? { ...apiDoc, profile: selectedVersion.snapshot }
      : apiDoc;

  const summary = toSummary(apiDoc);
  const author = getParty(apiDoc.authorPartyId);
  const recipients = (summary.recipientPartyIds ?? [])
    .map((id) => getParty(id))
    .filter((p): p is NonNullable<typeof p> => p !== undefined);
  const audit = docs.getAuditForDocument(apiDoc.id);

  // PWN lifecycle gates — one canPerform per event, denial copy attached.
  // PWN policies compose MATTER_ACCESS_POLICY; pass matterId so the policy
  // can resolve the matter-access edges.
  let pwnGates: readonly PwnEventGate[] = [];
  if (apiDoc.type === "pwn") {
    pwnGates = await Promise.all(
      PWN_EVENT_POLICIES.map(async ({ event, policy, denialCopy }) => {
        const decision = await accessControl.canPerform(
          policy,
          { documentId: apiDoc.id, matterId: apiDoc.matterId },
          viewer,
        );
        return {
          event,
          allowed: decision.ok,
          reason: decision.ok ? null : denialCopy,
        };
      }),
    );
  }

  // Edit-IEP affordance: gated by BOTH the iep.updateSections policy (who can
  // edit) AND the IEP lifecycle (when edits are allowed). Family/student fail
  // the policy; staff on a finalized IEP fail the lifecycle.
  const editIepDecision =
    apiDoc.type === "iep" && isLive
      ? await accessControl.canPerform(
          "iep.updateSections",
          { documentId: apiDoc.id, matterId: matter.id },
          viewer,
        )
      : { ok: false as const };
  const iepWorkflows =
    apiDoc.type === "iep" && isLive
      ? await ctx.getApi(workflowApiRef)
      : undefined;
  const iepEditableNow =
    iepWorkflows !== undefined ? isIepEditable(iepWorkflows, matter.id) : false;
  const iepSignableNow =
    iepWorkflows !== undefined ? isIepSignable(iepWorkflows, matter.id) : false;
  const showEditIep = editIepDecision.ok && iepEditableNow;

  // Edit-meeting-notice: gated on doc.state === "drafted" (notices have their
  // own simple lifecycle, not tied to an ARD workflow).
  const editNoticeDecision =
    apiDoc.type === "meeting_notice" && isLive
      ? await accessControl.canPerform(
          "meeting-notice.updateBody",
          { documentId: apiDoc.id, matterId: matter.id },
          viewer,
        )
      : { ok: false as const };
  const showEditNotice = editNoticeDecision.ok && apiDoc.state === "drafted";

  // Edit-PWN: gated on pwn.updateBody AND doc.state === "drafted".
  const editPwnDecision =
    apiDoc.type === "pwn" && isLive
      ? await accessControl.canPerform(
          "pwn.updateBody",
          { workflowId: apiDoc.id, matterId: matter.id },
          viewer,
        )
      : { ok: false as const };
  const showEditPwn = editPwnDecision.ok && apiDoc.state === "drafted";

  const showEditButton = showEditIep || showEditNotice || showEditPwn;
  const editButtonLabel = showEditIep
    ? "Edit sections"
    : showEditNotice
      ? "Edit notice"
      : "Edit body";
  const editAct: EditAct = showEditIep
    ? "iep.openComposer"
    : showEditNotice
      ? "meeting-notice.openComposer"
      : "pwn.openComposer";
  // Locked-IEP hint: shown only when the editor CAN edit by policy but the
  // lifecycle blocks it (finalized) and no edit button is showing.
  const showIepLockedHint =
    !showEditButton && editIepDecision.ok && !iepEditableNow;

  // Send-notice: only on a drafted meeting_notice whose viewer holds
  // meeting-notice.send. The handler also enforces §300.322(b) completeness
  // and the lifecycle gate; this keeps the button off broken states.
  const sendNoticeDecision =
    apiDoc.type === "meeting_notice" && apiDoc.state === "drafted"
      ? await accessControl.canPerform(
          "meeting-notice.send",
          { documentId: apiDoc.id, matterId: matter.id },
          viewer,
        )
      : { ok: false as const };

  // State pill: IEP rows derive from the linked ARD workflow's state; every
  // other doc type reads its own doc.state.
  const pill: StatePill | undefined = (() => {
    if (apiDoc.type === "iep" && iepWorkflows !== undefined) {
      const ard = iepWorkflows
        .listWorkflowsForMatter(matter.id)
        .find((w) => w.type === "ard" || w.type === "annual_review");
      if (ard !== undefined) return IEP_ARD_STATE_PILL[ard.state];
    }
    return STATE_PILL[apiDoc.state];
  })();

  // Pre-evaluate sign decisions for every signature row so the panel is
  // presentation-only — no policy calls happen in the view.
  const iepSignatures =
    apiDoc.type === "iep" && isLive
      ? docs.listSignaturesForDocument(apiDoc.id)
      : [];
  const iepSignDecisions: ReadonlyMap<string, CanResult> =
    iepSignatures.length > 0
      ? await evaluateSignDecisions(
          accessControl,
          apiDoc.id,
          matter.id,
          iepSignatures,
          viewer,
        )
      : new Map();

  return {
    kind: "ready",
    matterId: matter.id,
    matterTitle: matter.title,
    docId: apiDoc.id,
    docTitle: apiDoc.title,
    docType: apiDoc.type,
    typeLabel,
    sourceLabel: SOURCE_DISPLAY[apiDoc.source] ?? apiDoc.source,
    liveUpdatedAt: apiDoc.updatedAt,
    personaKind,
    viewer,
    ...(pill !== undefined ? { pill } : {}),
    documentForRender,
    versions,
    ...(selectedVersion !== undefined
      ? {
          selectedVersion: {
            versionN: selectedVersion.versionN,
            createdAt: selectedVersion.createdAt,
          },
        }
      : {}),
    ...(author !== undefined ? { author } : {}),
    recipients,
    audit,
    showEditButton,
    editButtonLabel,
    editAct,
    editHref: `/matters/${matter.id}/documents/${apiDoc.id}/edit`,
    showIepLockedHint,
    isPwn: apiDoc.type === "pwn" && isLive,
    pwnGates,
    summary,
    isMeetingNotice: apiDoc.type === "meeting_notice" && isLive,
    showSendNotice: sendNoticeDecision.ok && isLive,
    showSignaturePanel: apiDoc.type === "iep" && isLive,
    iepSignatures,
    iepSignDecisions,
    iepSignableNow,
    showCommentRail: isLive,
  };
}
