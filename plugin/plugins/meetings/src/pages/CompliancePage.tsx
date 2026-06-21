import type { ReactNode } from "react";
import {
  DetailWorkspace,
  DocumentCard,
  EmptyState,
  Link,
  RealtimeRefresh,
  type DocumentCardTone,
  type DocumentRosterRow,
  type PageRenderContext,
} from "@plugin/ui";
import { notFound } from "@plugin/runtime";
import { identityApiRef } from "@plugin/core";
import { MeetingStateChip } from "../components/MeetingStateChip.js";
import { meetingsApiRef } from "../apiRefs.js";
import { getMeetingsStore } from "../store.js";
import type { AgreementPosture, RequiredRole } from "../tables.js";
import { PwnSection } from "./PwnSection.js";
import { ConsentSection, type ConsentRow } from "./ConsentSection.js";
import { SafeguardsSection } from "./SafeguardsSection.js";
import { SignaturesSection, type SignatureRow } from "./SignaturesSection.js";
import { buildMeetingInnerTabs } from "./meetingInnerTabs.js";

/**
 * /meetings/:meetingId/compliance — the meeting's legal record.
 *
 * D3 rewrite (user feedback: "all the complexity has to be
 * hidden for the human"):
 *
 *   ┌────────────────────────────────────────────────────┐
 *   │ WHAT'S WAITING ON YOU                              │
 *   │ ┌────────────────────────────────────────────────┐ │
 *   │ │ One DocumentCard — the active document.        │ │
 *   │ │ Status + roster + plain-language description.  │ │
 *   │ │ One primary action.                            │ │
 *   │ └────────────────────────────────────────────────┘ │
 *   │                                                    │
 *   │ All documents (N)                                  │
 *   │ ┌────────────────────────────────────────────────┐ │
 *   │ │ Compact row per document — status dot, kind,   │ │
 *   │ │ title, status text, date. Click to expand.     │ │
 *   │ └────────────────────────────────────────────────┘ │
 *   │                                                    │
 *   │ > Show action panels (advanced)                    │
 *   └────────────────────────────────────────────────────┘
 *
 * Shape rule: the human sees ONE THING THEY NEED TO DO at
 * the top. Everything else compresses into the history
 * strip (clean and organized; not in the way). Action
 * composers / draft forms / sign-with-posture buttons live
 * inside a single <details> at the bottom for case
 * managers who need them.
 */
const ANNUAL_REMINDER_DAYS = 365;

const REQUIRED_PWN_FIELDS = [
  {
    id: "nature",
    label: "Nature of the action",
    placeholder: "What the district is proposing or refusing",
  },
  {
    id: "rationale",
    label: "Rationale",
    placeholder: "Why this action is appropriate",
  },
  {
    id: "options_considered",
    label: "Other options considered",
    placeholder: "Alternatives + why each was rejected",
  },
];

const ROLE_LABELS: Record<RequiredRole, string> = {
  parent: "Parent / guardian",
  lea_representative: "LEA representative",
  special_ed_teacher: "Special ed teacher",
  gen_ed_teacher: "Gen-ed teacher",
  related_service_provider: "Related service provider",
  evaluator: "Evaluator",
  child: "Student",
  interpreter: "Interpreter",
  transition_designee: "Transition designee",
  advocate: "Advocate",
  part_c_coordinator: "Part C coordinator",
  other: "Other",
};

function readFieldsFromSnapshot(snap: unknown): Record<string, string> {
  const context = (snap as { context?: { fields?: unknown } } | undefined)
    ?.context;
  const fields = context?.fields;
  if (typeof fields !== "object" || fields === null) return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(fields)) {
    if (typeof v === "string") out[k] = v;
    else if (v !== undefined && v !== null) out[k] = String(v);
  }
  return out;
}

interface DocumentSummary {
  readonly id: "pwn" | "consent" | "safeguards" | "signed-iep";
  readonly kind: string;
  readonly title: string;
  readonly citation: string;
  readonly statusLabel: string;
  readonly statusTone: DocumentCardTone;
  readonly summary: string;
  readonly roster: readonly DocumentRosterRow[];
  /** Lifecycle phase — drives ordering in the "All documents" strip. */
  readonly phase: number;
  readonly date?: string;
}

export async function CompliancePage(
  ctx: PageRenderContext,
): Promise<ReactNode> {
  const meetingId = ctx.params["meetingId"];
  if (meetingId === undefined) notFound();
  const api = await ctx.getApi(meetingsApiRef);
  const identity = await ctx.getApi(identityApiRef);
  const meeting = api.getMeeting(meetingId);
  if (meeting === undefined) notFound();
  const store = getMeetingsStore();
  const storedMeeting = store.getMeeting(meetingId);
  const student = store.getStudent(meeting.studentId);
  const studentName =
    student !== undefined
      ? `${student.firstName} ${student.lastName}`
      : meeting.studentId;
  const persona = await identity.getActivePersona();
  const directory = await identity.listAvailablePersonas();
  const displayNameOf = (id: string): string =>
    directory.find((p) => p.id === id)?.displayName ?? id;

  const isCaseManager =
    persona !== null &&
    (persona?.kind === "case_manager" ||
      persona?.kind === "special_ed_teacher" ||
      persona?.kind === "administrator");
  const isParent = persona !== null && persona?.kind === "family";
  const viewerKind = persona?.kind ?? "unknown";

  // ── PWN ────────────────────────────────────────────────────────────
  const pwns = store.listPwns(meetingId);
  const pwnStatusFor = async (
    id: string,
  ): Promise<"draft" | "sent" | "acknowledged"> => {
    const snap = await store.pwnSnapshots.get(id);
    const value = (snap as { value?: unknown } | undefined)?.value;
    if (value === "sent" || value === "acknowledged") return value;
    return "draft";
  };
  const pwnFieldsFor = async (id: string): Promise<Record<string, string>> => {
    const snap = await store.pwnSnapshots.get(id);
    return readFieldsFromSnapshot(snap);
  };
  const enrichedPwns = await Promise.all(
    pwns.map(async (p) => ({
      id: p.id,
      createdBy: p.createdBy,
      createdAt: p.createdAt,
      status: await pwnStatusFor(p.id),
      fields: await pwnFieldsFor(p.id),
      autoDrafted: p.createdBy === "meetings-bridge",
    })),
  );

  // ── Consent ────────────────────────────────────────────────────────
  const consents = store.listConsents(meeting.studentId);
  const consentStatusFor = async (
    id: string,
  ): Promise<"pending" | "granted" | "denied" | "revoked"> => {
    const snap = await store.consentSnapshots.get(id);
    const value = (snap as { value?: unknown } | undefined)?.value;
    if (value === "granted" || value === "denied" || value === "revoked")
      return value;
    return "pending";
  };
  const enrichedConsents: ConsentRow[] = await Promise.all(
    consents.map(async (c) => ({
      id: c.id,
      type: c.type,
      createdAt: c.createdAt,
      status: await consentStatusFor(c.id),
    })),
  );

  // ── Safeguards ─────────────────────────────────────────────────────
  const safeguards = store.listSafeguards(meetingId);
  const safeguardStatusFor = async (
    id: string,
  ): Promise<"presented" | "acknowledged"> => {
    const snap = await store.safeguardsSnapshots.get(id);
    const value = (snap as { value?: unknown } | undefined)?.value;
    return value === "acknowledged" ? "acknowledged" : "presented";
  };
  const enrichedSafeguards = await Promise.all(
    safeguards.map(async (s) => ({
      id: s.id,
      createdAt: s.createdAt,
      status: await safeguardStatusFor(s.id),
    })),
  );
  const safeguardAcksMs = enrichedSafeguards
    .filter((s) => s.status === "acknowledged")
    .map((s) => Date.parse(s.createdAt))
    .filter((ms) => !Number.isNaN(ms))
    .sort((a, b) => b - a)[0];
  const daysSinceLastSafeguardAck =
    safeguardAcksMs !== undefined
      ? Math.floor((Date.now() - safeguardAcksMs) / (1000 * 60 * 60 * 24))
      : null;
  const safeguardsAnnualDue =
    daysSinceLastSafeguardAck !== null &&
    daysSinceLastSafeguardAck >= ANNUAL_REMINDER_DAYS;

  // ── Signatures (Signed-IEP roster) ─────────────────────────────────
  const participants = store.listParticipants(meetingId);
  const requiredRoles = storedMeeting?.requiredRoles ?? [];
  const signatureRows: SignatureRow[] = requiredRoles.map((role) => {
    const participant = participants.find((p) => p.requiredRole === role);
    const status: SignatureRow["status"] =
      participant?.signatureAt !== undefined &&
      participant?.signatureAt !== null
        ? "signed"
        : "awaiting";
    return {
      role,
      roleLabel: ROLE_LABELS[role] ?? role,
      personId: participant?.personId ?? null,
      displayName:
        participant !== undefined ? displayNameOf(participant.personId) : null,
      status,
      signatureAt:
        participant?.signatureAt !== undefined &&
        participant.signatureAt !== null
          ? participant.signatureAt
          : null,
      agreement: participant?.agreement ?? null,
    };
  });
  const signedCount = signatureRows.filter((r) => r.status === "signed").length;
  const allSigned =
    signatureRows.length > 0 && signedCount === signatureRows.length;

  const viewerPersonaRole: RequiredRole | null =
    persona === null
      ? null
      : persona?.kind === "family"
        ? "parent"
        : persona?.kind === "special_ed_teacher"
          ? "special_ed_teacher"
          : persona?.kind === "gen_ed_teacher"
            ? "gen_ed_teacher"
            : persona?.kind === "related_service_provider"
              ? "related_service_provider"
              : persona?.kind === "student"
                ? "child"
                : persona?.kind === "evaluator"
                  ? "evaluator"
                  : persona?.kind === "administrator"
                    ? "lea_representative"
                    : null;

  const parentName =
    signatureRows.find((r) => r.role === "parent")?.displayName ?? null;
  const viewerPersonId = persona?.id ?? null;

  // ── Build document summaries (one entry per document
  //    type, populated from the data above). Order = lifecycle. ───────
  const documents: DocumentSummary[] = [];

  // PWN document(s)
  if (enrichedPwns.length === 0) {
    documents.push({
      id: "pwn",
      kind: "Notice",
      title: "Prior Written Notice",
      citation: "§300.503",
      statusLabel: "Not yet drafted",
      statusTone: "neutral",
      summary: isCaseManager
        ? "The notice will be auto-drafted once the team reaches consensus, or you can draft it manually below."
        : "The team hasn't drafted a notice yet for this meeting.",
      roster: [
        {
          id: "pwn-parent",
          label: "Parent / guardian",
          personName: isParent ? "You" : parentName,
          state: "Not yet sent",
          tone: "neutral",
        },
      ],
      phase: 1,
    });
  } else {
    for (const pwn of enrichedPwns) {
      documents.push({
        id: "pwn",
        kind: "Notice",
        title: "Prior Written Notice",
        citation: "§300.503",
        statusLabel: pwnStatusLabel(pwn.status),
        statusTone: pwnStatusTone(pwn.status),
        summary: pwnSummary(pwn.status, pwn.autoDrafted, isParent),
        roster: [
          {
            id: "pwn-parent",
            label: "Parent / guardian",
            personName: isParent ? "You" : parentName,
            state:
              pwn.status === "acknowledged"
                ? "Acknowledged"
                : pwn.status === "sent"
                  ? isParent
                    ? "Awaiting your acknowledgement"
                    : "Awaiting acknowledgement"
                  : "Not yet sent",
            tone:
              pwn.status === "acknowledged"
                ? "success"
                : pwn.status === "sent"
                  ? "warn"
                  : "neutral",
          },
        ],
        phase: 1,
        date: pwn.createdAt,
      });
    }
  }

  // Consent document(s)
  if (enrichedConsents.length === 0) {
    documents.push({
      id: "consent",
      kind: "Consent",
      title: "Initial evaluation / services",
      citation: "§300.300",
      statusLabel: "Not started",
      statusTone: "neutral",
      summary: isCaseManager
        ? "No consent request open. Start one for initial evaluation or initial services in the action panels."
        : "The team hasn't requested consent yet for this meeting.",
      roster: [
        {
          id: "consent-parent",
          label: "Parent / guardian",
          personName: isParent ? "You" : parentName,
          state: "Not yet requested",
          tone: "neutral",
        },
      ],
      phase: 2,
    });
  } else {
    for (const c of enrichedConsents) {
      documents.push({
        id: "consent",
        kind: "Consent",
        title:
          c.type === "initial_evaluation"
            ? "Initial evaluation"
            : "Initial services",
        citation: "§300.300",
        statusLabel: consentStatusLabel(c.status),
        statusTone: consentStatusTone(c.status),
        summary: consentSummary(c.status, c.type, isParent),
        roster: [
          {
            id: "consent-parent",
            label: "Parent / guardian",
            personName: isParent ? "You" : parentName,
            state: consentRosterState(c.status, isParent),
            tone: consentStatusTone(c.status),
            at: c.createdAt,
          },
        ],
        phase: 2,
        date: c.createdAt,
      });
    }
  }

  // Procedural Safeguards
  documents.push({
    id: "safeguards",
    kind: "Safeguards",
    title: "Procedural Safeguards Notice (annual)",
    citation: "§300.504",
    statusLabel: safeguardsStatusLabel(enrichedSafeguards, safeguardsAnnualDue),
    statusTone: safeguardsStatusTone(
      enrichedSafeguards,
      safeguardsAnnualDue,
      isCaseManager,
    ),
    summary: safeguardsSummary(
      enrichedSafeguards,
      daysSinceLastSafeguardAck,
      isParent,
    ),
    roster:
      enrichedSafeguards.length === 0
        ? [
            {
              id: "safeguards-empty",
              label: "Parent / guardian",
              personName: isParent ? "You" : parentName,
              state: "Not delivered",
              tone: "neutral",
            },
          ]
        : enrichedSafeguards.map(
            (s, i): DocumentRosterRow => ({
              id: `safeguards-${s.id}`,
              label:
                enrichedSafeguards.length > 1
                  ? `Delivery #${String(i + 1)}`
                  : "Parent / guardian",
              personName: isParent ? "You" : parentName,
              state:
                s.status === "acknowledged"
                  ? "Acknowledged"
                  : isParent
                    ? "Awaiting your acknowledgement"
                    : "Awaiting acknowledgement",
              tone: s.status === "acknowledged" ? "success" : "warn",
              at: s.createdAt,
            }),
          ),
    phase: 3,
    ...(enrichedSafeguards[0] !== undefined
      ? { date: enrichedSafeguards[0].createdAt }
      : {}),
  });

  // Signed IEP
  documents.push({
    id: "signed-iep",
    kind: "IEP",
    title: "Signed IEP",
    citation: "§300.321 · §300.323",
    statusLabel: iepStatusLabel(signedCount, signatureRows.length, allSigned),
    statusTone: iepStatusTone(
      signatureRows,
      viewerPersonaRole,
      viewerPersonId,
      isParent,
      isCaseManager,
      allSigned,
    ),
    summary: iepSummary(
      signedCount,
      signatureRows.length,
      allSigned,
      isCaseManager,
      isParent,
    ),
    roster: signatureRows.map(
      (r): DocumentRosterRow => {
        const isViewerRow =
          (isParent && r.role === "parent") || r.personId === viewerPersonId;
        return {
          id: `sig-${r.role}`,
          label: r.roleLabel,
          personName: isViewerRow ? "You" : r.displayName,
          state: signatureRowState(r, isViewerRow),
          tone: signatureRowTone(r),
          ...(r.signatureAt !== null ? { at: r.signatureAt } : {}),
        };
      },
    ),
    phase: 4,
  });

  documents.sort((a, b) => a.phase - b.phase);

  // ── Decision grid: which single document is ACTIVE for this
  //    persona right now? See pickActiveDocument JSDoc for the
  //    priority order. ─────────────────────────────────────────────────
  const activeId = pickActiveDocument({
    isCaseManager,
    isParent,
    viewerPersonaRole,
    viewerPersonId,
    enrichedPwns,
    enrichedConsents,
    enrichedSafeguards,
    signatureRows,
    safeguardsAnnualDue,
    allSigned,
  });

  const activeDocument =
    activeId !== "none"
      ? (documents.find((d) => d.id === activeId) ?? null)
      : null;

  return (
    <>
      <RealtimeRefresh
        on={[
          "meeting.pwn_sent",
          "meeting.pwn_acknowledged",
          "meeting.consent_started",
          "meeting.consent_granted",
          "meeting.consent_denied",
          "meeting.consent_revoked",
          "meeting.safeguards_presented",
          "meeting.safeguards_acknowledged",
          "meeting.signature_recorded",
          "meeting.adjourned",
          "meeting.consensus_reached",
        ]}
      />
      <DetailWorkspace
        titleBar={{
          icon: "📂",
          title: isParent
            ? `Your record — ${studentName}`
            : `Compliance — ${studentName}`,
          meta: (
            <>
              <span>
                {isParent
                  ? activeDocument !== null
                    ? "One thing is waiting on you. Everything else is here for reference."
                    : "No action waiting. Here's the full record for this meeting."
                  : "Documents this meeting produces. The legal floor."}
              </span>
              <MeetingStateChip state={meeting.state} />
            </>
          ),
          actions: (
            <Link href={`/meetings/${meetingId}`} className="text-accent">
              ← Meeting
            </Link>
          ),
        }}
        innerTabs={{
          tabs: buildMeetingInnerTabs(meetingId),
          activeId: "compliance",
        }}
        center={
          <div className="flex flex-col gap-4">
            {/* ZONE 1 — What's waiting on you. ONE card, hero. */}
            {activeDocument !== null ? (
              <section
                data-compliance-zone="active"
                className="flex flex-col gap-2"
              >
                <h2
                  className="uppercase tracking-eyebrow font-semibold"
                  style={{
                    color: "var(--ui-muted)",
                    fontSize: "var(--ui-text-label)",
                  }}
                >
                  {isParent
                    ? "What's waiting on you"
                    : isCaseManager
                      ? "Active document"
                      : "What needs attention"}
                </h2>
                <DocumentCard
                  id={activeDocument.id}
                  kind={activeDocument.kind}
                  title={activeDocument.title}
                  citation={activeDocument.citation}
                  statusLabel={activeDocument.statusLabel}
                  statusTone={activeDocument.statusTone}
                  summary={activeDocument.summary}
                  roster={activeDocument.roster}
                  defaultOpen
                />
              </section>
            ) : (
              <EmptyState
                title="No action waiting"
                description={
                  isParent
                    ? "Every document the school sent has been acknowledged or signed. Open the history below to read any of them again."
                    : "All documents for this meeting are in a settled state."
                }
              />
            )}

            {/* ZONE 2 — Compact history strip of every other
                document. Click a row to expand. */}
            <section
              data-compliance-zone="history"
              className="flex flex-col gap-2"
            >
              <h2
                className="uppercase tracking-eyebrow font-semibold"
                style={{
                  color: "var(--ui-muted)",
                  fontSize: "var(--ui-text-label)",
                }}
              >
                All documents · {String(documents.length)}
              </h2>
              <ol
                className="rounded-md border overflow-hidden"
                style={{
                  borderColor: "var(--ui-hairline)",
                  background: "var(--ui-surface)",
                }}
                data-compliance-history
              >
                {documents.map((doc, i) => (
                  <DocumentSummaryRow
                    key={`${doc.id}-${i}`}
                    doc={doc}
                    isActive={doc.id === activeId}
                  />
                ))}
              </ol>
            </section>

            {/* ZONE 3 — Action panels. Collapsed by default.
                Power-user / case-manager affordances live here:
                draft PWN, send notice, present safeguards, sign-
                with-posture, request consent. Hidden because most
                personas only need the hero card above. */}
            <details
              className="rounded-md border"
              style={{
                borderColor: "var(--ui-hairline-soft)",
                background: "var(--ui-canvas-soft)",
              }}
            >
              <summary
                className="cursor-pointer px-3 py-2 font-medium"
                style={{
                  color: "var(--ui-ink-soft)",
                  fontSize: "var(--ui-text-meta)",
                }}
              >
                Action panels — compose · send · acknowledge · sign
              </summary>
              <div className="flex flex-col gap-4 px-3 py-3">
                <PwnSection
                  meetingId={meetingId}
                  studentId={meeting.studentId}
                  requiredFields={REQUIRED_PWN_FIELDS}
                  pwns={enrichedPwns}
                  canDraft={isCaseManager}
                  viewerKind={viewerKind}
                />
                <ConsentSection
                  studentId={meeting.studentId}
                  meetingId={meetingId}
                  consents={enrichedConsents}
                  canStart={isCaseManager}
                  canDecide={isParent}
                  viewerKind={viewerKind}
                />
                <SafeguardsSection
                  meetingId={meetingId}
                  studentId={meeting.studentId}
                  safeguards={enrichedSafeguards}
                  canPresent={isCaseManager}
                  canAcknowledge={isParent}
                  viewerKind={viewerKind}
                />
                <SignaturesSection
                  meetingId={meetingId}
                  studentId={meeting.studentId}
                  rows={signatureRows}
                  canSignAnyRole={isCaseManager}
                  viewerPersonaRole={viewerPersonaRole}
                  viewerPersonId={viewerPersonId}
                  canAdjourn={isCaseManager && allSigned}
                />
              </div>
            </details>

            {/* Subtle footer with deep-link to state timeline + audit log. */}
            <footer
              className="flex items-center justify-end gap-3 pt-1"
              style={{
                color: "var(--ui-muted)",
                fontSize: "var(--ui-text-label)",
              }}
            >
              <Link
                href={`/meetings/${meetingId}/state`}
                className="text-accent"
              >
                State timeline →
              </Link>
              {isCaseManager && (
                <Link
                  href={`/meetings/${meetingId}/audit`}
                  className="text-accent"
                >
                  Full activity log →
                </Link>
              )}
            </footer>
          </div>
        }
      />
    </>
  );
}

/* ─── Document history strip row ───────────────────────────── */

function DocumentSummaryRow(props: {
  doc: DocumentSummary;
  isActive: boolean;
}): ReactNode {
  const dotColor = TONE_TO_DOT[props.doc.statusTone];
  return (
    <li
      className="flex items-center gap-3 border-b px-4 py-2 last:border-0"
      style={{
        borderColor: "var(--ui-hairline-soft)",
        background: props.isActive ? "var(--ui-canvas-soft-1)" : "transparent",
      }}
    >
      <span
        aria-hidden
        className="inline-block h-2 w-2 rounded-full shrink-0"
        style={{ background: dotColor }}
        title={props.doc.statusLabel}
      />
      <span
        className="uppercase tracking-eyebrow font-semibold w-24 shrink-0"
        style={{
          color: "var(--ui-muted)",
          fontSize: "var(--ui-text-label)",
        }}
      >
        {props.doc.kind}
      </span>
      <span
        className="min-w-0 flex-1 truncate font-medium"
        style={{ color: "var(--ui-ink)", fontSize: "var(--ui-text-meta)" }}
      >
        {props.doc.title}
      </span>
      <span
        className="hidden md:inline shrink-0"
        style={{
          color: "var(--ui-muted)",
          fontSize: "var(--ui-text-label)",
        }}
      >
        {props.doc.statusLabel}
      </span>
      {props.doc.date !== undefined && (
        <span
          className="hidden md:inline shrink-0"
          style={{
            color: "var(--ui-subtle)",
            fontSize: "var(--ui-text-label)",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {formatHistoryDate(props.doc.date)}
        </span>
      )}
      {props.isActive && (
        <span
          className="shrink-0 inline-flex items-center rounded-sm px-1.5 py-0.5"
          style={{
            background: "var(--ui-accent-soft)",
            color: "var(--ui-accent-strong)",
            fontSize: 9,
            fontWeight: 600,
            letterSpacing: "0.06em",
            textTransform: "uppercase",
          }}
        >
          You're here
        </span>
      )}
    </li>
  );
}

const TONE_TO_DOT: Record<DocumentCardTone, string> = {
  neutral: "var(--ui-subtle)",
  accent: "var(--ui-accent-strong)",
  success: "var(--ui-success-strong)",
  warn: "var(--ui-warn-strong)",
  danger: "var(--ui-danger-strong)",
  info: "var(--ui-info)",
};

function formatHistoryDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/* ─── Decision grid: pick the active document ──────────────── */

interface ActiveDocumentInput {
  readonly isCaseManager: boolean;
  readonly isParent: boolean;
  readonly viewerPersonaRole: RequiredRole | null;
  readonly viewerPersonId: string | null;
  readonly enrichedPwns: ReadonlyArray<{
    status: "draft" | "sent" | "acknowledged";
  }>;
  readonly enrichedConsents: ReadonlyArray<{
    status: "pending" | "granted" | "denied" | "revoked";
  }>;
  readonly enrichedSafeguards: ReadonlyArray<{
    status: "presented" | "acknowledged";
  }>;
  readonly signatureRows: readonly SignatureRow[];
  readonly safeguardsAnnualDue: boolean;
  readonly allSigned: boolean;
}

type ActiveDocumentId =
  | "pwn"
  | "consent"
  | "safeguards"
  | "signed-iep"
  | "none";

function pickActiveDocument(i: ActiveDocumentInput): ActiveDocumentId {
  // Parent priority — whatever requires their decision first.
  if (i.isParent) {
    if (i.enrichedConsents.some((c) => c.status === "pending")) return "consent";
    if (i.enrichedPwns.some((p) => p.status === "sent")) return "pwn";
    if (i.enrichedSafeguards.some((s) => s.status !== "acknowledged"))
      return "safeguards";
    if (
      i.signatureRows.some(
        (r) => r.role === "parent" && r.status === "awaiting",
      )
    ) {
      return "signed-iep";
    }
    return "none";
  }

  // Any signer whose own row is still awaiting → IEP.
  if (
    i.viewerPersonaRole !== null &&
    i.signatureRows.some(
      (r) =>
        r.status === "awaiting" &&
        ((r.role === i.viewerPersonaRole &&
          (i.viewerPersonId === null || r.personId === i.viewerPersonId)) ||
          r.personId === i.viewerPersonId),
    )
  ) {
    return "signed-iep";
  }

  // Case manager priorities.
  if (i.isCaseManager) {
    if (
      i.signatureRows.length > 0 &&
      i.signatureRows.some((r) => r.status === "awaiting")
    ) {
      return "signed-iep";
    }
    if (i.allSigned) return "signed-iep";
    if (i.safeguardsAnnualDue) return "safeguards";
    if (i.enrichedPwns.length === 0) return "pwn";
  }
  return "none";
}

/* ─── Per-document copy + tone helpers ─────────────────────── */

function pwnStatusLabel(status: "draft" | "sent" | "acknowledged"): string {
  switch (status) {
    case "draft":
      return "Drafted, awaiting send";
    case "sent":
      return "Sent, awaiting acknowledgement";
    case "acknowledged":
      return "Acknowledged";
  }
}

function pwnStatusTone(
  status: "draft" | "sent" | "acknowledged",
): DocumentCardTone {
  switch (status) {
    case "draft":
      return "warn";
    case "sent":
      return "accent";
    case "acknowledged":
      return "success";
  }
}

function pwnSummary(
  status: "draft" | "sent" | "acknowledged",
  autoDrafted: boolean,
  isParent: boolean,
): string {
  if (status === "draft") {
    return autoDrafted
      ? "Auto-drafted from the team's recorded decisions. Required fields must be filled before sending."
      : "Drafted by the case manager. Required fields must be filled before sending.";
  }
  if (status === "sent") {
    return isParent
      ? "This notice has been sent to you. You have 5 business days to acknowledge before the team may convene."
      : "Sent to the family. The 5-day federal acknowledgement window is running.";
  }
  return isParent
    ? "You acknowledged receipt. The team may now convene per §300.503."
    : "The family acknowledged. The team may now convene.";
}

function consentStatusLabel(
  status: "pending" | "granted" | "denied" | "revoked",
): string {
  switch (status) {
    case "pending":
      return "Awaiting your decision";
    case "granted":
      return "Granted";
    case "denied":
      return "Denied";
    case "revoked":
      return "Revoked";
  }
}

function consentStatusTone(
  status: "pending" | "granted" | "denied" | "revoked",
): DocumentCardTone {
  switch (status) {
    case "pending":
      return "warn";
    case "granted":
      return "success";
    case "denied":
    case "revoked":
      return "danger";
  }
}

function consentSummary(
  status: "pending" | "granted" | "denied" | "revoked",
  type: "initial_evaluation" | "initial_services",
  isParent: boolean,
): string {
  const subject =
    type === "initial_evaluation" ? "the initial evaluation" : "initial services";
  if (status === "pending") {
    return isParent
      ? `Your decision is requested to authorize ${subject}. You may grant, deny, or revoke. Federal law (§300.300) protects all three choices.`
      : `Family decision pending on ${subject}. The team cannot proceed without consent.`;
  }
  if (status === "granted") {
    return isParent
      ? `You granted consent for ${subject}.`
      : `Family granted consent for ${subject}.`;
  }
  if (status === "denied") {
    return isParent
      ? `You declined consent for ${subject}. The district cannot proceed. You may change this decision at any time.`
      : `Family declined consent for ${subject}. The team should revisit at the next meeting.`;
  }
  return isParent ? "You revoked consent. Services have been paused." : "Family revoked consent. Services were paused.";
}

function consentRosterState(
  status: "pending" | "granted" | "denied" | "revoked",
  isParent: boolean,
): string {
  if (status === "pending")
    return isParent ? "Your decision needed" : "Awaiting parent";
  if (status === "granted") return "Granted";
  if (status === "denied") return "Denied";
  return "Revoked";
}

function safeguardsStatusLabel(
  list: ReadonlyArray<{ status: "presented" | "acknowledged" }>,
  annualDue: boolean,
): string {
  if (annualDue) return "Annual delivery overdue";
  if (list.length === 0) return "Not delivered";
  const ack = list.filter((s) => s.status === "acknowledged").length;
  if (ack === list.length) return "Acknowledged";
  return "Awaiting acknowledgement";
}

function safeguardsStatusTone(
  list: ReadonlyArray<{ status: "presented" | "acknowledged" }>,
  annualDue: boolean,
  isCaseManager: boolean,
): DocumentCardTone {
  if (annualDue && isCaseManager) return "danger";
  if (list.length === 0) return "neutral";
  const ack = list.filter((s) => s.status === "acknowledged").length;
  if (ack === list.length) return "success";
  return "warn";
}

function safeguardsSummary(
  list: ReadonlyArray<{ status: "presented" | "acknowledged" }>,
  daysSinceLastAck: number | null,
  isParent: boolean,
): string {
  if (list.length === 0) {
    return isParent
      ? "The procedural safeguards notice (your rights under IDEA) has not been delivered yet."
      : "The procedural safeguards notice has not been delivered for this meeting.";
  }
  const ack = list.filter((s) => s.status === "acknowledged").length;
  if (ack === list.length) {
    return isParent
      ? `You acknowledged the procedural safeguards${
          daysSinceLastAck !== null
            ? ` ${String(daysSinceLastAck)} days ago.`
            : "."
        }`
      : `Family acknowledged${
          daysSinceLastAck !== null
            ? ` ${String(daysSinceLastAck)} days ago.`
            : "."
        } Annual reminder fires at 365 days.`;
  }
  return isParent
    ? "You haven't acknowledged the procedural safeguards yet. They list your rights under IDEA."
    : "Safeguards delivered; awaiting parent acknowledgement.";
}

function iepStatusLabel(
  signedCount: number,
  total: number,
  allSigned: boolean,
): string {
  if (total === 0) return "No signers required";
  if (allSigned) return `All ${String(signedCount)} signed`;
  return `${String(signedCount)} of ${String(total)} signed`;
}

function iepStatusTone(
  rows: readonly SignatureRow[],
  viewerPersonaRole: RequiredRole | null,
  viewerPersonId: string | null,
  isParent: boolean,
  isCaseManager: boolean,
  allSigned: boolean,
): DocumentCardTone {
  if (rows.length === 0) return "neutral";
  if (allSigned) return "success";
  const viewerAwaiting = rows.some(
    (r) =>
      r.status === "awaiting" &&
      ((viewerPersonaRole !== null && r.role === viewerPersonaRole) ||
        r.personId === viewerPersonId),
  );
  if (viewerAwaiting) return "warn";
  if (isCaseManager || isParent) return "accent";
  return "accent";
}

function iepSummary(
  signedCount: number,
  total: number,
  allSigned: boolean,
  isCaseManager: boolean,
  isParent: boolean,
): string {
  if (total === 0) {
    return "Required-signer roster hasn't been populated yet.";
  }
  if (allSigned) {
    return isCaseManager
      ? "All required signatures are in. You can adjourn the meeting and lock the IEP record."
      : isParent
        ? "Everyone has signed. The IEP is the active record for your child."
        : "All required signatures collected.";
  }
  return isParent
    ? "Your signature plus the school team's are needed. You may sign with full agreement, with exceptions, or in disagreement — federal law protects all three postures."
    : `${String(total - signedCount)} signature${
        total - signedCount === 1 ? "" : "s"
      } still needed before the IEP can be locked.`;
}

function signatureRowState(
  row: SignatureRow,
  isViewerRow: boolean,
): string {
  if (row.status === "signed") {
    const posture = postureLabel(row.agreement);
    return `Signed — ${posture}`;
  }
  return isViewerRow ? "Your signature needed" : "Awaiting";
}

function signatureRowTone(row: SignatureRow): DocumentCardTone {
  if (row.status === "signed") {
    if (row.agreement === "disagree") return "danger";
    if (row.agreement === "agree_with_exceptions") return "warn";
    return "success";
  }
  return "warn";
}

function postureLabel(agreement: AgreementPosture | null): string {
  if (agreement === "agree") return "Agree";
  if (agreement === "agree_with_exceptions") return "Agree with exceptions";
  if (agreement === "disagree") return "Disagree";
  return "Signed";
}
