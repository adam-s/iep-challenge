import { getActiveTenantId } from "@/db/queries/tenant";
import {
  listMissingNotices,
  listOverdueIeps,
  listServicesWithZeroSessions,
  summarizeCompliance,
} from "@/db/queries/compliance";
import { getNow } from "@/lib/clock/now";
import {
  Body,
  Caption,
  CareGapCard,
  PageHeader,
  PageShell,
  RowFrame,
  RowList,
  Section,
} from "@/components/primitives";

const OBLIGATION_ROW = [
  {
    id: "OBL-004",
    label: "Annual ARD review",
    citation: "34 CFR §300.324(b)(1)",
  },
  {
    id: "OBL-014",
    label: "Implementation notice acknowledgement",
    citation: "34 CFR §300.323(d) — Texas TAC §89.1075(b)",
  },
  {
    id: "OBL-008",
    label: "Service-minute delivery",
    citation: "34 CFR §300.323(c)(2)",
  },
] as const;

export default async function CompliancePage() {
  const tenantId = await getActiveTenantId();
  const today = await getNow();

  const [overdueIeps, missingNotices, zeroSessionServices, summary] =
    await Promise.all([
      listOverdueIeps(tenantId, today),
      listMissingNotices(tenantId),
      listServicesWithZeroSessions(tenantId),
      summarizeCompliance(tenantId),
    ]);

  const cards: Array<React.ComponentProps<typeof CareGapCard>> = [
    {
      headline:
        overdueIeps.length === 0
          ? "All annual reviews on time"
          : `${overdueIeps.length} annual review${overdueIeps.length === 1 ? "" : "s"} overdue`,
      detail: `OBL-004 · ${summary.totalActiveIeps} active plans in the district`,
      status: overdueIeps.length > 0 ? "overdue" : "ok",
      action: { label: "View overdue", href: "#obl-004" },
    },
    {
      headline:
        missingNotices.length === 0
          ? "All notices acknowledged"
          : `${missingNotices.length} acknowledgement${missingNotices.length === 1 ? "" : "s"} missing`,
      detail: "OBL-014 · awaiting implementer response",
      status: missingNotices.length > 0 ? "warning" : "ok",
      action: { label: "View missing", href: "#obl-014" },
    },
    {
      headline:
        zeroSessionServices.length === 0
          ? "All services delivering"
          : `${zeroSessionServices.length} service${zeroSessionServices.length === 1 ? "" : "s"} with zero sessions`,
      detail: "OBL-008 · planned but never billed",
      status: zeroSessionServices.length > 0 ? "warning" : "ok",
      action: { label: "View services", href: "#obl-008" },
    },
  ];

  return (
    <PageShell>
      <PageHeader
        eyebrow="Compliance · TEA / state monitoring view"
        title="District compliance snapshot"
        description="Audit voice. Obligation IDs visible because this audience expects them. The same data the case manager sees as deadline chips appears here as obligation rows."
      />

      <section
        aria-label="Obligation rollup"
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
      >
        {cards.map((c) => (
          <CareGapCard key={c.headline} {...c} />
        ))}
      </section>

      <ObligationBlock
        anchor="obl-004"
        obligation={OBLIGATION_ROW[0]}
        emptyLabel="All annual reviews are on time."
        rows={overdueIeps.map((r) => ({
          studentId: r.studentId,
          studentName: r.studentName,
          context: r.annualReviewDueAt
            ? `Was due ${formatAbsolute(r.annualReviewDueAt)}`
            : "Renewal date missing",
          ageDays: r.daysOverdue,
        }))}
      />

      <ObligationBlock
        anchor="obl-014"
        obligation={OBLIGATION_ROW[1]}
        emptyLabel="All implementers have acknowledged."
        rows={missingNotices.map((r) => ({
          studentId: r.studentId,
          studentName: r.studentName,
          context: `${r.recipientName} · ${r.deliveredAt ? `delivered ${formatAbsolute(r.deliveredAt.toISOString())}` : "not yet delivered"}`,
        }))}
      />

      <ObligationBlock
        anchor="obl-008"
        obligation={OBLIGATION_ROW[2]}
        emptyLabel="Every service has at least one session logged."
        rows={zeroSessionServices.map((r) => ({
          studentId: r.studentId,
          studentName: r.studentName,
          context: `${r.serviceType} · planned ${r.minutesPlanned ?? "—"} min, 0 logged`,
        }))}
      />
    </PageShell>
  );
}

interface ComplianceRowData {
  studentId: string;
  studentName: string;
  context: string;
  ageDays?: number;
}

function ObligationBlock({
  anchor,
  obligation,
  rows,
  emptyLabel,
}: {
  anchor: string;
  obligation: { id: string; label: string; citation: string };
  rows: ComplianceRowData[];
  emptyLabel: string;
}) {
  return (
    <Section
      eyebrow={`${obligation.id} · ${obligation.citation}`}
      title={obligation.label}
      action={
        <Caption numeric>
          {rows.length} {rows.length === 1 ? "case" : "cases"}
        </Caption>
      }
      bodyClassName="p-0"
    >
      <div id={anchor}>
        {rows.length === 0 ? (
          <div className="px-4 py-4">
            <Body muted>{emptyLabel}</Body>
          </div>
        ) : (
          <RowList ariaLabel={obligation.label}>
            {rows.map((r, i) => (
              <ComplianceCaseRow key={`${r.studentId}-${i}`} row={r} />
            ))}
          </RowList>
        )}
      </div>
    </Section>
  );
}

function ComplianceCaseRow({ row }: { row: ComplianceRowData }) {
  // Compliance row slot mapping (same anatomy as every other row in the app):
  //   status     — overdue when > 30 days late, warning otherwise
  //   subject    — student name
  //   context    — the obligation-specific line (deadline, recipient, service)
  //   timeState  — "32d" age delta when known; numeric so it aligns down the
  //                column with other tabular figures
  //   action     — Open student
  const status =
    row.ageDays != null && row.ageDays > 30 ? "overdue" : "warning";
  return (
    <RowFrame
      status={status}
      subject={row.studentName}
      context={row.context}
      timeState={row.ageDays != null ? `${row.ageDays}d` : undefined}
      timeStateNumeric
      href={`/students/${row.studentId}`}
      actionLabel="Open student"
    />
  );
}

function formatAbsolute(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
