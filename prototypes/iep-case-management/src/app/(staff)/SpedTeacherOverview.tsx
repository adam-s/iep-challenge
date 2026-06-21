import {
  ActionRow,
  CareGapCard,
  Caption,
  OutstandingOrdersPanel,
  PageHeader,
  PageShell,
  RowList,
  Section,
  TrustSignal,
  toneFromStatus,
  type OrderItem,
} from "@/components/primitives";
import {
  getSpedTeacherOverview,
  type SpedActionRow,
  type SpedOverviewSummary,
} from "@/db/queries/sped-teacher-overview";
import { getActiveTenantId } from "@/db/queries/tenant";
import type { ActingPersona } from "@/types/graph";
import { getNow } from "@/lib/clock/now";

export async function SpedTeacherOverview({
  persona,
}: {
  persona: ActingPersona;
}) {
  const tenantId = await getActiveTenantId();
  const today = await getNow();
  const overview = await getSpedTeacherOverview(tenantId, persona, today);

  // Partition actions by kind so each work stream gets its own section.
  const evidenceRows = overview.actions.filter(
    (a) =>
      a.kind === "goal_evidence_overdue" || a.kind === "goal_evidence_warning",
  );
  const supportRows = overview.actions.filter((a) => a.kind === "support_due");
  const invitationRows = overview.actions.filter((a) => a.kind === "ard_invite");
  const assignmentRows = overview.actions.filter(
    (a) => a.kind === "new_assignment",
  );

  const allClear =
    evidenceRows.length === 0 &&
    supportRows.length === 0 &&
    invitationRows.length === 0 &&
    assignmentRows.length === 0;

  return (
    <PageShell>
      <div data-sped-actions>
        <PageHeader
          eyebrow={`${greeting(today)} · ${persona.displayName}`}
          title={overview.summary.headline}
          description="Today’s instructional work — grouped by what each item asks of you."
        />
      </div>

      {allClear ? (
        <TrustSignal
          headline="No instructional actions pending."
          detail={summaryDetail(overview.summary)}
          asOf={formatTime(overview.summary.lastUpdated)}
        />
      ) : null}

      {evidenceRows.length > 0 ? (
        <SectionBlock
          id="evidence-to-capture"
          title="Evidence to capture"
          subtitle="Goals trending stale — capture a probe to keep the data honest."
          count={evidenceRows.length}
          flushBody
        >
          <RowList ariaLabel="Evidence to capture">
            {evidenceRows.map((row) => (
              <SpedActionRowAdapter
                key={row.id}
                row={row}
                /* For evidence rows, the goal statement IS the subject of
                   the work; the student name + clock provide context and
                   time. */
                subject={row.context}
                context={row.student}
              />
            ))}
          </RowList>
        </SectionBlock>
      ) : null}

      {supportRows.length > 0 ? (
        <SectionBlock
          id="supports-to-deliver"
          title="Supports to deliver today"
          subtitle="Scheduled supports for the periods that have started or are starting now."
          count={supportRows.length}
          flushBody
        >
          <RowList ariaLabel="Supports to deliver">
            {supportRows.map((row) => (
              <SpedActionRowAdapter
                key={row.id}
                row={row}
                subject={row.student}
                context={[row.context, row.decision].filter(Boolean).join(" · ")}
                actionLabel="Mark delivered"
              />
            ))}
          </RowList>
        </SectionBlock>
      ) : null}

      {invitationRows.length > 0 ? (
        <SectionBlock
          id="ard-invitations"
          title="ARD invitations"
          subtitle="Confirm or decline before the meeting; your participation is part of the record."
          count={invitationRows.length}
        >
          <OutstandingOrdersPanel
            heading="Pending ARD invitations"
            items={invitationRows.map<OrderItem>((row) => ({
              headline: row.decision,
              detail: `${row.context} · ${row.clock}`,
              status: row.status === "overdue" ? "overdue" : "info",
              href: row.action.href,
            }))}
            emptyLabel="No pending invitations."
          />
        </SectionBlock>
      ) : null}

      {assignmentRows.length > 0 ? (
        <SectionBlock
          id="new-assignments"
          title="New IEP assignments"
          subtitle="Newly assigned supports or services — acknowledge once you’ve read them."
          count={assignmentRows.length}
        >
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {assignmentRows.map((row) => (
              <CareGapCard
                key={row.id}
                headline={row.decision}
                detail={`${row.context} · ${row.clock}`}
                status="warning"
                action={{ label: row.action.label, href: row.action.href }}
              />
            ))}
          </div>
        </SectionBlock>
      ) : null}

      {overview.watch.length > 0 ? (
        <SectionBlock
          id="students-to-watch"
          title="Students to watch"
          subtitle="Students whose progress evidence has slipped across multiple goals."
          count={overview.watch.length}
        >
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {overview.watch.map((w) => (
              <CareGapCard
                key={w.studentId}
                headline={w.studentName}
                detail={w.detail}
                status={w.status}
                action={{ label: "Open student", href: w.href }}
              />
            ))}
          </div>
        </SectionBlock>
      ) : null}

      <TrustSignal
        headline="Panel current."
        detail={summaryDetail(overview.summary)}
        asOf={formatTime(overview.summary.lastUpdated)}
      />
    </PageShell>
  );
}

function SectionBlock({
  id,
  title,
  subtitle,
  count,
  flushBody,
  children,
}: {
  id: string;
  title: string;
  subtitle: string;
  count: number;
  /** Set when the body is a RowList that should go edge-to-edge inside the
   *  Section frame. Sections with CareGapCard grids keep default padding. */
  flushBody?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Section
      title={title}
      description={subtitle}
      action={<Caption numeric>{count} open</Caption>}
      bodyClassName={flushBody ? "p-0" : undefined}
    >
      <div id={id} aria-labelledby={id}>
        {children}
      </div>
    </Section>
  );
}

function SpedActionRowAdapter({
  row,
  subject,
  context,
  actionLabel,
}: {
  row: SpedActionRow;
  subject: string;
  context?: string;
  actionLabel?: string;
}) {
  return (
    <ActionRow
      tone={toneFromStatus(row.status)}
      subject={subject}
      context={context}
      timeState={row.clock}
      href={row.action.href}
      actionLabel={actionLabel ?? row.action.label}
    />
  );
}

function summaryDetail(s: SpedOverviewSummary): string {
  const parts: string[] = [];
  parts.push(`${s.goalsCurrentCount} goal${s.goalsCurrentCount === 1 ? "" : "s"} current`);
  parts.push(
    s.supportsDueToday === 0
      ? "no supports due"
      : `${s.supportsDueToday} support${s.supportsDueToday === 1 ? "" : "s"} due`,
  );
  parts.push(
    s.newAssignmentCount === 0
      ? "no new assignments"
      : `${s.newAssignmentCount} new assignment${s.newAssignmentCount === 1 ? "" : "s"}`,
  );
  parts.push(
    s.pendingArdInvitationCount === 0
      ? "no pending invitations"
      : `${s.pendingArdInvitationCount} pending invitation${s.pendingArdInvitationCount === 1 ? "" : "s"}`,
  );
  return parts.join(" · ");
}

function greeting(d: Date): string {
  const h = d.getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

function formatTime(d: Date): string {
  return d.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}
