/**
 * TimelineDetail — the detail shown in the right pane when a timeline row is
 * selected. Mirrors the conversation's TimelineItem pattern: a polymorphic model
 * discriminated by `kind`, with a renderer switch. New data types (signatures, a
 * deadline, any derived payload) land by adding a `kind` variant + a case — the
 * pane and the timeline never change. Kept minimal for now; it's the seam to grow.
 *
 *   base:    DetailBase   (every detail has a title)
 *   variant: StepDetail   (a workflow lifecycle step — the only kind today)
 *   union:   TimelineDetail = StepDetail | …            ← extend here
 *   build:   detailFor(node)  maps a StateTimelineNode → a detail model
 *   render:  <TimelineDetailPane detail={…} />          switches on kind
 */
import { type ReactNode } from "react";
import { Check, Circle, X, type LucideIcon } from "lucide-react";
import { Avatar, AvatarFallback, Heading, KeyValueRow, SectionLabel, StatusPill, Text, type StatusTone, type StateTimelineNode, type TimelineStatus } from "@keystone/ui";
import type { DeadlineStatus, DeadlineView, WorkflowSignatureView } from "@keystone/plugin-caseload-common";

interface DetailBase {
  readonly title: string;
}

/** A workflow lifecycle step (the kind every current timeline node maps to). */
export interface StepDetail extends DetailBase {
  readonly kind: "step";
  readonly status: TimelineStatus;
  readonly subtitle?: string;
  readonly blockedBy?: readonly string[];
  /** The signature roster gating this step (a signing step) — who's signed, who's pending. */
  readonly signatures?: readonly WorkflowSignatureView[];
  /** A compliance deadline on this workflow (e.g. the active IEP's annual review). */
  readonly deadline?: DeadlineView;
}

/** The discriminated union — grows one member per detail type we surface. */
export type TimelineDetail = StepDetail;

const STATUS: Record<TimelineStatus, { readonly label: string; readonly tone: StatusTone }> = {
  done: { label: "Done", tone: "success" },
  active: { label: "In progress", tone: "info" },
  future: { label: "Upcoming", tone: "neutral" },
  terminal: { label: "Complete", tone: "success" },
  denied: { label: "Stopped", tone: "danger" },
};

/** Map a selected timeline node to its detail model. Today everything is a step. */
export function detailFor(node: StateTimelineNode & { signatures?: readonly WorkflowSignatureView[]; deadline?: DeadlineView }): TimelineDetail {
  return {
    kind: "step",
    title: node.title,
    status: node.status,
    ...(node.detail !== undefined ? { subtitle: node.detail } : {}),
    ...(node.blockedBy !== undefined ? { blockedBy: node.blockedBy.map((b) => b.reason) } : {}),
    ...(node.signatures !== undefined ? { signatures: node.signatures } : {}),
    ...(node.deadline !== undefined ? { deadline: node.deadline } : {}),
  };
}

const DEADLINE_TONE: Record<DeadlineStatus, { readonly tone: StatusTone; readonly label: string }> = {
  overdue: { tone: "danger", label: "Overdue" },
  due_soon: { tone: "warning", label: "Due soon" },
  ok: { tone: "success", label: "On track" },
};

/** A compliance deadline as a toned chip + the due date — the at-a-glance alert. */
function DeadlineRow({ deadline }: { readonly deadline: DeadlineView }) {
  const t = DEADLINE_TONE[deadline.status];
  const due = new Date(deadline.dueDate).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
  const rel =
    deadline.daysRemaining < 0
      ? `${String(Math.abs(deadline.daysRemaining))} days overdue`
      : deadline.daysRemaining === 0
        ? "due today"
        : `in ${String(deadline.daysRemaining)} days`;
  // The label + date read as ONE continuous line on the left ("Annual review · due
  // … · in N days"); the chip sits at the right edge, aligning with the Status chip
  // above. Mirrors KeyValueRow's rhythm (min-h-9, hairline divider) by hand since
  // the label isn't a separate justified column here.
  return (
    <div className="flex min-h-9 items-center justify-between gap-6 border-border [&:not(:last-child)]:border-b">
      <span className="text-body text-muted-foreground">
        <span className="font-medium text-foreground">{deadline.label}</span> · due {due} · {rel}
      </span>
      <StatusPill tone={t.tone}>{t.label}</StatusPill>
    </div>
  );
}

const humanRole = (role: string): string => role.replace(/_/g, " ");
const initials = (id: string): string => id.slice(0, 2).toUpperCase();

/** A signature's status as a toned icon + label — mirrors the IEP merge box. */
function sigStatus(sig: WorkflowSignatureView): { readonly Icon: LucideIcon; readonly cls: string; readonly label: string } {
  if (!sig.signed) {
    return sig.stale
      ? { Icon: Circle, cls: "text-warning", label: "Signed — earlier version" }
      : { Icon: Circle, cls: "text-muted-foreground", label: "Pending" };
  }
  switch (sig.posture) {
    case "disagree":
      return { Icon: X, cls: "text-danger", label: "Declined" };
    case "agree_with_exceptions":
      return { Icon: Check, cls: "text-warning", label: "Signed, with exceptions" };
    default:
      return { Icon: Check, cls: "text-success", label: "Signed" };
  }
}

/**
 * The signature roster gating a signing step — the state machine can't advance to
 * "In effect" until every slot is signed. Pending signers read as the blockers.
 */
function SignatureChecklist({ signatures }: { readonly signatures: readonly WorkflowSignatureView[] }) {
  const signed = signatures.filter((s) => s.signed).length;
  return (
    <div className="grid gap-2">
      <SectionLabel>Signatures · {signed} of {signatures.length} signed</SectionLabel>
      <ul className="grid gap-2">
        {signatures.map((sig) => {
          const st = sigStatus(sig);
          return (
            <li key={`${sig.partyId}-${sig.role}`} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm">
              <span className="flex min-w-0 items-center gap-2">
                <Avatar className="size-6"><AvatarFallback className="text-[10px]">{initials(sig.partyId)}</AvatarFallback></Avatar>
                <span className="truncate text-foreground">
                  <span className="font-medium">{sig.partyId}</span>
                  <span className="text-muted-foreground"> · {humanRole(sig.role)}</span>
                </span>
              </span>
              <span className={`flex shrink-0 items-center gap-1 font-medium ${st.cls}`}>
                <st.Icon className="size-3.5 shrink-0" aria-hidden />
                {st.label}
                {sig.signed && sig.signedVersionN !== null ? (
                  <span className="font-mono text-xs font-normal text-muted-foreground"> · v{sig.signedVersionN}</span>
                ) : null}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function StepDetailView({ detail }: { readonly detail: StepDetail }) {
  const s = STATUS[detail.status];
  return (
    <div className="grid gap-3">
      <SectionLabel>Step</SectionLabel>
      <Heading level={3}>{detail.title}</Heading>
      {/* A couple of values via the KeyValueRow primitive — Status (chip) + Detail (text). */}
      <div>
        <KeyValueRow label="Status"><StatusPill tone={s.tone}>{s.label}</StatusPill></KeyValueRow>
        {detail.deadline !== undefined ? <DeadlineRow deadline={detail.deadline} /> : null}
        {detail.subtitle !== undefined && detail.deadline === undefined ? <KeyValueRow label="Detail">{detail.subtitle}</KeyValueRow> : null}
      </div>
      {detail.signatures !== undefined && detail.signatures.length > 0 ? (
        <SignatureChecklist signatures={detail.signatures} />
      ) : null}
    </div>
  );
}

/** The right-pane renderer — switches on the detail kind (extend with each new variant). */
export function TimelineDetailPane({ detail }: { readonly detail: TimelineDetail | null }) {
  if (detail === null) return <Text tone="muted">Select a step.</Text>;
  let body: ReactNode;
  switch (detail.kind) {
    case "step":
      body = <StepDetailView detail={detail} />;
      break;
    default:
      body = <Text tone="muted">No detail.</Text>;
  }
  return body;
}
