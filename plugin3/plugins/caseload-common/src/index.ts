/**
 * @keystone/plugin-caseload-common — the caseload surface's shared contract.
 *
 * The caseload is a CROSS-PLUGIN aggregation: the backend resolves the signed-in
 * principal's roster of matters (the "spine") and then lets any number of domain
 * plugins enrich each row with their own derived state (IEP HEAD status, open
 * changes, due dates, …). The enrichment seam is a backend ExtensionPoint that
 * plugins fill with a `CaseloadContributor`; the assembled `CaseloadRow[]` is what
 * the frontend renders. This package holds ONLY the shared shapes so both tiers —
 * and every contributing plugin — agree on one definition.
 *
 * Pure types/constants. No react, no hono, no drizzle.
 */
import { z } from "zod";
import { all, any, edge, kindIn, policy, principalId, target, type Policy, type Principal } from "@keystone/rights";
import { DirectoryPredicate, GUARDIAN_RELATIONSHIPS, PERSONA_KINDS, type GuardianRelationship, type Person } from "@keystone/plugin-directory-common";
import { IEP_DOC_TYPE } from "@keystone/plugin-iep-common";
import { ARD_WORKFLOW_TYPE } from "@keystone/plugin-iep-meeting-common";
import { PWN_DOC_TYPE } from "@keystone/plugin-pwn-common";
import { MEETING_NOTICE_DOC_TYPE } from "@keystone/plugin-meeting-notice-common";
import { FILE_DOC_TYPE } from "@keystone/plugin-files-common";
import { PROGRESS_DOC_TYPE } from "@keystone/plugin-progress-common";

// The timeline aggregates across domains; re-export the two constants its server
// needs (the IEP doc type + the ARD workflow type) so the caseload backend has one
// import site for the domain vocabulary it stitches together.
export { IEP_DOC_TYPE, ARD_WORKFLOW_TYPE };

export const CASELOAD_PLUGIN_ID = "caseload";

/** Realtime topic the surface publishes/subscribes on (signal-only). */
export const CASELOAD_TOPIC = "caseload/notices";

/**
 * The semantic tone of a status cell. Intentionally a local union (NOT imported
 * from @keystone/ui) so this contract stays pure — its members are exactly the
 * frontend's `StatusTone`, so a cell's tone passes straight to `<StatusPill>`.
 */
export type CaseloadTone = "success" | "warning" | "danger" | "info" | "neutral";

/**
 * A derived-state cell a contributor attaches to a row, keyed by the
 * contributor's `key`. A discriminated union on `kind`; it grows one member per
 * contributor as they land (slice 1 ships only `iepStatus`).
 */
export type CaseloadCell =
  | {
      readonly kind: "iepStatus";
      readonly label: string;
      readonly tone: CaseloadTone;
    }
  | {
      /** The in-force IEP's annual-review status — the compliance column. */
      readonly kind: "reviewDue";
      readonly label: string;
      readonly tone: CaseloadTone;
    }
  | {
      /** Parent-consent status (§300.300) — the most relevant consent's state. */
      readonly kind: "consentStatus";
      readonly label: string;
      readonly tone: CaseloadTone;
    }
  | {
      /** Evaluation status (§300.301–306) — the most relevant evaluation's state. */
      readonly kind: "evaluationStatus";
      readonly label: string;
      readonly tone: CaseloadTone;
    };

/** One student in the caseload — the spine fields plus contributor-filled cells. */
export interface CaseloadRow {
  readonly matterId: string;
  readonly studentName: string;
  /** Contributor cells, keyed by `CaseloadContributor.key`. Empty until contributors enrich. */
  readonly cells: Readonly<Record<string, CaseloadCell>>;
}

/** What the aggregator hands each contributor: the resolved row keys + the caller. */
export interface CaseloadEnrichInput {
  readonly matterIds: readonly string[];
  readonly principal: Principal;
}

/**
 * A cross-plugin contributor. `enrich` returns a map keyed by matterId so the
 * aggregator can attach `cell` to the matching row under `key`. Synchronous +
 * pure over its injected services (the module captures them) — one batch call,
 * no per-row fan-out.
 */
export interface CaseloadContributor {
  readonly key: string;
  enrich(input: CaseloadEnrichInput): ReadonlyMap<string, CaseloadCell>;
}

/** The ExtensionPoint registry contributors add themselves to (filled by modules). */
export interface CaseloadContributorRegistry {
  addContributor(contributor: CaseloadContributor): void;
}

// ── Collaborators ──────────────────────────────────────────────────────────────
// A collaborator on a matter IS a directory edge (subject = person, object = the
// matter). "Add a collaborator" = grant the edge directly (no invite/accept) —
// someone with grant authority adds a person and that is that. The edge grants
// matter access immediately via matterAccessExpr.

/**
 * The persona kind → directory predicate to grant when adding that person. The
 * predicate is what actually grants matter access (matterAccessExpr keys off it),
 * so it's derived from kind server-side, not chosen. Kinds absent here
 * (administrator — blanket access; auditor/system) are never added as collaborators.
 */
export const KIND_TO_PREDICATE: Readonly<Record<string, string>> = {
  family: DirectoryPredicate.GUARDIAN_OF,
  student: DirectoryPredicate.IS_STUDENT,
  case_manager: DirectoryPredicate.CASE_MANAGES,
  special_ed_teacher: DirectoryPredicate.TEACHES,
  gen_ed_teacher: DirectoryPredicate.TEACHES,
  evaluator: DirectoryPredicate.EVALUATES,
  related_service_provider: DirectoryPredicate.TEACHES,
};

/**
 * Who may grant collaborators on a matter: an administrator, or a case manager
 * WITH a CASE_MANAGES edge to that matter. The SERVER enforces this on every
 * add/remove; the frontend affords it (shows the controls) with the same shape.
 * Mirrors iep.updateSections — the case's responsible staff.
 */
export const collaboratorGrantPolicy: Policy = policy(
  "caseload.grantCollaborator",
  any(
    kindIn("administrator"),
    all(kindIn("case_manager"), edge(DirectoryPredicate.CASE_MANAGES, principalId, target("matterId"))),
  ),
);

export const MatterIdInput = z.object({ matterId: z.string().min(1) });
export type MatterIdInput = z.infer<typeof MatterIdInput>;

/**
 * Open a new case — slice 1 is just the student's name (the matter title).
 * Demographics (grade, DOB) and team assignment are later slices, deliberately out.
 */
// Re-export the guardian-relationship vocabulary so the frontend (the intake
// dropdown) reads it from the API package it already imports.
export { GUARDIAN_RELATIONSHIPS, type GuardianRelationship } from "@keystone/plugin-directory-common";

/**
 * Opening a case captures the student AND their guardian together — the journey
 * can't move without a parent (§300.30). The guardian is EITHER an existing person
 * (reused by `personId` — a sibling's parent, someone already in the directory) OR
 * a new person created inline (`displayName` + optional `email`). Identity lives on
 * the person; the `relationship` is per-student and lands as an attribute on the
 * GUARDIAN_OF edge (editable later). `guardian` is optional so a case can still be
 * opened when the parent isn't known yet.
 */
// The guardian FIELDS — reused by the intake (createStudent) and by adding a
// guardian to an existing case (addGuardian). EITHER an existing person (reused by
// `personId`) OR a new one (`displayName` + optional `email`); `relationship` is
// per-student and lands on the GUARDIAN_OF edge.
const GuardianFields = z.object({
  personId: z.string().min(1).optional(),
  displayName: z.string().trim().min(1).max(200).optional(),
  email: z.string().trim().max(320).optional(),
  relationship: z.enum(GUARDIAN_RELATIONSHIPS),
});
const hasGuardianIdentity = (g: z.infer<typeof GuardianFields>): boolean => g.personId !== undefined || g.displayName !== undefined;
const guardianRefineMsg = { message: "guardian needs either an existing personId or a new displayName" };
/** The guardian payload shared across createStudent / addGuardian (existing or new). */
export type GuardianFieldsInput = z.infer<typeof GuardianFields>;

export const CreateStudentInput = z.object({
  name: z.string().trim().min(1).max(200),
  // `guardian` optional so a case can still be opened when the parent isn't known yet.
  guardian: GuardianFields.refine(hasGuardianIdentity, guardianRefineMsg).optional(),
});
export type CreateStudentInput = z.infer<typeof CreateStudentInput>;

/** A pickable existing guardian for the intake typeahead (slim — identity only). */
export interface GuardianCandidate {
  readonly id: string;
  readonly displayName: string;
  readonly email: string | null;
}

/** A guardian on a case — the person's identity + their (editable) relationship to the student. */
export interface GuardianView {
  readonly personId: string;
  readonly displayName: string;
  readonly email: string | null;
  /** The relationship attribute on the edge (absent for legacy/unspecified edges). */
  readonly relationship?: GuardianRelationship;
  /** When the guardianship began (edge startAt), or null if open from creation. */
  readonly since: string | null;
}

/** Attach a guardian (existing or new) to an existing case. */
export const AddGuardianInput = GuardianFields.extend({ matterId: z.string().min(1) }).refine(hasGuardianIdentity, guardianRefineMsg);
export type AddGuardianInput = z.infer<typeof AddGuardianInput>;

/** Change a guardian's relationship to the student. */
export const UpdateGuardianInput = z.object({
  matterId: z.string().min(1),
  personId: z.string().min(1),
  relationship: z.enum(GUARDIAN_RELATIONSHIPS),
});
export type UpdateGuardianInput = z.infer<typeof UpdateGuardianInput>;

/** End a guardianship (remove the guardian from the case; the person is retained). */
export const RemoveGuardianInput = z.object({ matterId: z.string().min(1), personId: z.string().min(1) });
export type RemoveGuardianInput = z.infer<typeof RemoveGuardianInput>;

/**
 * The student's identity + demographics for the Detail tab. `name` is the matter
 * title; the demographics live in the matter's `identifiers` blob (so new fields
 * need no migration). Each demographic is null when unset. (Editing the name is a
 * later slice — it stays the title set at intake.)
 */
export interface StudentDetailView {
  readonly matterId: string;
  readonly name: string;
  readonly grade: string | null;
  readonly dateOfBirth: string | null;
  readonly studentId: string | null;
}

/** Patch a student's demographics (any subset). Stored on the matter's identifiers. */
export const UpdateStudentInput = z.object({
  matterId: z.string().min(1),
  grade: z.string().trim().max(40).optional(),
  dateOfBirth: z.string().trim().max(40).optional(),
  studentId: z.string().trim().max(80).optional(),
});
export type UpdateStudentInput = z.infer<typeof UpdateStudentInput>;

/** What `createStudent` returns — the new matter's id, so the UI can navigate to it. */
export interface CreateStudentResult {
  readonly matterId: string;
}

// ── People registry (admin) ──────────────────────────────────────────────────
// The directory owns the Person entity (in directory-common); the CRUD API rides
// the caseload router (option A), so the validation + the admin gate live here.
// Re-export the person types so the frontend imports people + caseload from one
// place. `people.admin` is the gate on every people endpoint — administrators
// only; the page affords it the same way (me.kind === "administrator").

export type { Person, PersonaKind } from "@keystone/plugin-directory-common";
export { PERSONA_KINDS } from "@keystone/plugin-directory-common";

/** Who may manage the people registry: administrators only (no matter edge — it's global). */
export const peopleAdminPolicy: Policy = policy("people.admin", kindIn("administrator"));

/** One name-ordered page of people + the total (for the pager) and the echoed page coords. */
export interface PeoplePageView {
  readonly people: readonly Person[];
  readonly total: number;
  readonly page: number;
  readonly pageSize: number;
}

/** List a page of the registry. Defaults: page 1, 25 per page (the table's page size). */
export const ListPeopleInput = z.object({
  page: z.number().int().positive().default(1),
  pageSize: z.number().int().positive().max(100).default(25),
});
export type ListPeopleInput = z.infer<typeof ListPeopleInput>;

/** Create a person — name + persona kind, optional email. */
export const CreatePersonInput = z.object({
  displayName: z.string().trim().min(1).max(200),
  kind: z.enum(PERSONA_KINDS),
  email: z.string().trim().max(320).optional(),
});
export type CreatePersonInput = z.infer<typeof CreatePersonInput>;

/** Patch a person — any subset of the mutable fields. `active:false` is the soft delete. */
export const UpdatePersonInput = z.object({
  id: z.string().min(1),
  displayName: z.string().trim().min(1).max(200).optional(),
  kind: z.enum(PERSONA_KINDS).optional(),
  email: z.string().trim().max(320).optional(),
  active: z.boolean().optional(),
});
export type UpdatePersonInput = z.infer<typeof UpdatePersonInput>;

/** Add a person to the matter team. `kind` selects the predicate (KIND_TO_PREDICATE). */
export const AddCollaboratorInput = z.object({
  matterId: z.string().min(1),
  personId: z.string().min(1),
  kind: z.string().min(1),
});
export type AddCollaboratorInput = z.infer<typeof AddCollaboratorInput>;

/** Remove ends the specific (predicate, person, matter) edge. */
export const RemoveCollaboratorInput = z.object({
  matterId: z.string().min(1),
  personId: z.string().min(1),
  predicate: z.string().min(1),
});
export type RemoveCollaboratorInput = z.infer<typeof RemoveCollaboratorInput>;

/** One collaborator row: the person (id + resolved name) + the relationship (directory predicate) they hold. */
export interface CollaboratorView {
  readonly personId: string;
  /** The person's display name from the registry, or the id when no person record exists. */
  readonly displayName: string;
  readonly predicate: string;
}

// ── State timeline ───────────────────────────────────────────────────────────
// A matter's workflows shaped as a tree for the State-timeline tab: each workflow
// is a node whose children are its lifecycle steps (done/active/future), or a
// terminal/denied end. Structurally a subset of @keystone/ui's StateTimelineNode,
// so the frontend renders it directly.

export type WorkflowTreeStatus = "done" | "active" | "future" | "terminal" | "denied";

/**
 * One required signature, shaped for the timeline's signing step. The signing
 * state can't advance until every slot is signed (the state-machine gate), so the
 * timeline surfaces the roster: who has signed (and at which IEP version) and who
 * is still pending.
 */
export interface WorkflowSignatureView {
  readonly partyId: string;
  readonly role: string;
  /** VALIDLY signed — a stale act (covers a superseded version) reads false, matching the IEP's allSigned. */
  readonly signed: boolean;
  readonly posture: string | null;
  /** The IEP version this signature covers; null while pending. */
  readonly signedVersionN: number | null;
  /** Signed, but against a superseded version — re-signing is needed. */
  readonly stale: boolean;
}

/**
 * A compliance deadline derived from the workflow/IEP dates (e.g. the annual
 * review due a year after the IEP took effect). `status` is relative to "now":
 * overdue (past), due_soon (within the warning window), or ok.
 */
export type DeadlineStatus = "ok" | "due_soon" | "overdue";

export interface DeadlineView {
  /** What's due — e.g. "Annual review". */
  readonly label: string;
  /** ISO date the obligation is due. */
  readonly dueDate: string;
  readonly status: DeadlineStatus;
  /** Days until due; negative when overdue. */
  readonly daysRemaining: number;
}

export interface WorkflowTreeNode {
  readonly id: string;
  readonly title: string;
  readonly status: WorkflowTreeStatus;
  /** A subtle line under the title (e.g. the current state label). */
  readonly detail?: string;
  /**
   * The signatures GATING this step — present on a signature-collection step
   * (the ARD's adjourned_recording). The step can't advance until all are signed.
   */
  readonly signatures?: readonly WorkflowSignatureView[];
  /** A compliance deadline on this workflow (e.g. the active IEP's annual review). */
  readonly deadline?: DeadlineView;
  /**
   * A non-blocking heads-up on this workflow — e.g. it started out of the canonical
   * sequence (ahead of a stage that should precede it). Rendered as a warning line.
   */
  readonly flag?: { readonly label: string };
  readonly children?: readonly WorkflowTreeNode[];
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Compute a recurring review deadline from an effective date. Pure + time-injected
 * (`nowISO` is passed, never read) so it's deterministic and testable. Defaults:
 * a 12-month interval (the annual review, §300.324(b)) with a 30-day warning window.
 */
export function reviewDeadline(
  effectiveISO: string,
  nowISO: string,
  opts?: { readonly label?: string; readonly intervalMonths?: number; readonly soonDays?: number },
): DeadlineView {
  const due = new Date(effectiveISO);
  due.setMonth(due.getMonth() + (opts?.intervalMonths ?? 12));
  return deadlineFromDue(due.toISOString(), nowISO, opts);
}

/** Project an absolute due instant (a deadlines-table row's dueAt) into a DeadlineView. */
export function deadlineFromDue(
  dueISO: string,
  nowISO: string,
  opts?: { readonly label?: string; readonly soonDays?: number },
): DeadlineView {
  const label = opts?.label ?? "Annual review";
  const soonDays = opts?.soonDays ?? 30;
  const daysRemaining = Math.floor((new Date(dueISO).getTime() - new Date(nowISO).getTime()) / DAY_MS);
  const status: DeadlineStatus = daysRemaining < 0 ? "overdue" : daysRemaining <= soonDays ? "due_soon" : "ok";
  return { label, dueDate: new Date(dueISO).toISOString(), status, daysRemaining };
}

/** Project a deadline into its caseload column cell (a short, toned chip). */
export function reviewDueCell(deadline: DeadlineView): Extract<CaseloadCell, { kind: "reviewDue" }> {
  const byStatus: Record<DeadlineStatus, { readonly label: string; readonly tone: CaseloadTone }> = {
    overdue: { label: "Overdue", tone: "danger" },
    due_soon: { label: "Due soon", tone: "warning" },
    ok: { label: "On track", tone: "success" },
  };
  return { kind: "reviewDue", ...byStatus[deadline.status] };
}

// ── Documents (the file room) ────────────────────────────────────────────────
// The student's "Files" tab lists the matter's DOCUMENTS OF RECORD — the IEP
// itself plus the formal artifacts delivered to a parent (PWN, meeting notices).
// See temp/design/documents-as-files-page.md. The message/comment conversation is
// NOT a file (it's the Conversation). Assessment/evaluation reports are deferred —
// and don't yet exist as a document type, so this allowlist excludes them by
// omission (default-deny): a new doc type is OUT until deliberately added here.

/**
 * The doc types the file room shows — an ALLOWLIST, so anything new (a future
 * "assessment", or the "message" conversation) is excluded until added on purpose.
 * Derived from each doc-type plugin's own constant so the strings can't drift.
 */
export const DOCUMENT_OF_RECORD_TYPES: readonly string[] = [
  IEP_DOC_TYPE,
  PWN_DOC_TYPE,
  MEETING_NOTICE_DOC_TYPE,
  // P7: uploads + executed artifacts, and periodic progress reports, ARE
  // documents of record (the file room is where the family finds them).
  FILE_DOC_TYPE,
  PROGRESS_DOC_TYPE,
];

/** True when a document type is a document of record (belongs in the file room). */
export function isDocumentOfRecord(type: string): boolean {
  return DOCUMENT_OF_RECORD_TYPES.includes(type);
}

/**
 * One file-room row — the document-of-record fields the Files tab renders. A flat
 * projection of the document (no body/profile): id, type, title, the author of
 * record, the lifecycle state, and when it last changed. Read-only — slice 1 lists;
 * version history + diffs are later slices (the design note's §6 b/c).
 */
export interface DocumentRecordView {
  readonly id: string;
  readonly type: string;
  readonly title: string;
  readonly authorPartyId: string;
  readonly state: string;
  readonly updatedAt: string;
}

/** One document's id — the input for the per-document version history (slice b). */
export const DocumentIdInput = z.object({ documentId: z.string().min(1) });
export type DocumentIdInput = z.infer<typeof DocumentIdInput>;

/**
 * One row of a document's version history — a content revision ("commit"). The
 * append-only `doc_versions` chain: which numbered version, a short change summary,
 * who authored it, and when. The snapshot itself is NOT shipped here — the History
 * view only TELLS the chain; the per-field DIFF is a separate read (documentDiff).
 */
export interface DocumentVersionView {
  readonly versionN: number;
  readonly changeSummary: string | null;
  readonly createdByPartyId: string;
  readonly createdAt: string;
}

// ── Document diff (slice c) ──────────────────────────────────────────────────
// The "what changed" between two committed snapshots — the redline. Because real
// versions now exist (slice b stores the snapshot per write), a diff computed from
// them is TRUTHFUL, not fabricated: this is the step that lifts iep-as-pr §6.6.
// The diff is a FLAT, field-level comparison (added / removed / changed leaves)
// over the snapshot's content — never a fake "added/modified" badge on the list.

/** Which way a field moved between the base version and the compared one. */
export type DiffKind = "added" | "removed" | "changed";

/**
 * One changed field between two versions. `path` is the dotted leaf key (e.g.
 * "title", "profile.body.plaafp"); `before`/`after` are the leaf values rendered as
 * strings (null when the field is absent on that side). Order is stable by path.
 */
export interface DocumentFieldDiff {
  readonly path: string;
  readonly kind: DiffKind;
  readonly before: string | null;
  readonly after: string | null;
}

/**
 * The diff of ONE version against its immediate predecessor (GitHub-commit style).
 * `versionN` is the compared (newer) version; `baseVersionN` is the predecessor it
 * is compared against (null for v1 — the creation version has no base, so `fields`
 * is empty and the UI reads it as "initial content"). The fields list is the
 * redline; an empty list on a v>1 means the content was unchanged that revision.
 */
export interface DocumentDiffView {
  readonly versionN: number;
  readonly baseVersionN: number | null;
  readonly fields: readonly DocumentFieldDiff[];
}

/** The input for a version diff: the document + the (newer) version to explain. */
export const DocumentDiffInput = z.object({
  documentId: z.string().min(1),
  versionN: z.number().int().positive(),
});
export type DocumentDiffInput = z.infer<typeof DocumentDiffInput>;

/**
 * Flatten a snapshot to dotted leaf paths → stringified leaf values. Objects
 * recurse; arrays + primitives are leaves (an array is JSON-stringified so a
 * reordered/edited list reads as one changed field, not a noisy per-index diff).
 * Pure + dependency-free so both tiers can share it.
 */
export function flattenSnapshot(value: unknown, prefix = ""): Readonly<Record<string, string>> {
  const out: Record<string, string> = {};
  if (value !== null && typeof value === "object" && !Array.isArray(value)) {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      const path = prefix === "" ? k : `${prefix}.${k}`;
      if (v !== null && typeof v === "object" && !Array.isArray(v)) {
        Object.assign(out, flattenSnapshot(v, path));
      } else {
        out[path] = typeof v === "string" ? v : JSON.stringify(v);
      }
    }
  } else if (prefix !== "") {
    out[prefix] = typeof value === "string" ? value : JSON.stringify(value);
  }
  return out;
}

/**
 * The pure redline: compare two flattened snapshots → the sorted field diffs. A
 * key only on `after` is "added", only on `before` is "removed", and a key on both
 * with a different value is "changed". Unchanged keys are omitted. `base`
 * undefined (the creation version) yields an empty diff — initial content, no redline.
 */
export function diffSnapshots(
  base: Readonly<Record<string, unknown>> | undefined,
  next: Readonly<Record<string, unknown>>,
): readonly DocumentFieldDiff[] {
  if (base === undefined) return [];
  const a = flattenSnapshot(base);
  const b = flattenSnapshot(next);
  const fields: DocumentFieldDiff[] = [];
  for (const path of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const before = path in a ? a[path]! : null;
    const after = path in b ? b[path]! : null;
    if (before === after) continue;
    const kind: DiffKind = before === null ? "added" : after === null ? "removed" : "changed";
    fields.push({ path, kind, before, after });
  }
  return fields.sort((x, y) => x.path.localeCompare(y.path));
}

// ── age-driven milestones (P7d) — pure P2 clock consumers ─────────────────────
/** The audit/deadline channel age milestones fire on (registered as a timeline channel). */
export const MILESTONES_CHANNEL = "milestones";
/** Transition planning: the annual review BEFORE the student turns 14 must add it. */
export const TRANSITION_CLOCK = "transition_14";
/** §300.320(c): the rights-transfer notice is due NOT LATER than one year before 18. */
export const AOM_CLOCK = "age_of_majority_18";

// ── the compliance rollup (P7c) — every pending clock across my caseload ──────
export interface ComplianceDeadlineRow {
  readonly matterId: string;
  readonly studentName: string;
  readonly clockId: string;
  readonly dueAt: string;
  /** The clock's own plain-language notice title (emit-time language, verbatim). */
  readonly title: string;
  readonly overdue: boolean;
}
