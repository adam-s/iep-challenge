import {
  ActionRow,
  CareGapCard,
  Caption,
  PageHeader,
  PageShell,
  RowList,
  Section,
  TrustSignal,
  toneFromStatus,
} from "@/components/primitives";
import { getAdminOverview, type AdminDecisionRow } from "@/db/queries/admin-overview";
import { getActiveTenantId } from "@/db/queries/tenant";
import { getNow } from "@/lib/clock/now";

// Suppress unused import warning while StatusPill stays available for future
// admin surfaces; the queue itself uses ActionRow's status dot now.
void null;

export async function AdminOverview({ actorName }: { actorName: string }) {
  const tenantId = await getActiveTenantId();
  const today = await getNow();
  const overview = await getAdminOverview(tenantId, today);

  return (
    <PageShell>
      <PageHeader
        eyebrow={`${greeting(today)} · ${actorName}`}
        title={overview.summary.highestRiskHeadline}
        description="Ranked by administrator action first: signatures, discipline decisions, legal-party gaps, records clocks, transfers, and 504 oversight."
      />

      <Section
        title="Administrator decisions"
        description="Work that needs your signature, approval, or escalation."
        action={
          <Caption numeric>
            {overview.summary.pendingDecisionCount} open
          </Caption>
        }
        bodyClassName="p-0"
      >
        {overview.decisions.length === 0 ? (
          <div className="px-4 py-3">
            <TrustSignal
              headline="No decisions pending."
              detail="No administrator signatures, appointments, or escalations are queued."
              asOf={formatTime(overview.summary.lastUpdated)}
            />
          </div>
        ) : (
          <RowList ariaLabel="Administrator decisions">
            {overview.decisions.map((row) => (
              <AdminActionRow key={row.id} row={row} />
            ))}
          </RowList>
        )}
      </Section>

      <Section
        title="District risk watch"
        description="Groups to monitor or escalate before they become a signature problem."
      >
        {overview.risks.length === 0 ? (
          <TrustSignal
            headline="No district risk groups."
            detail={`${overview.summary.totalActiveIeps} active plans with no surfaced admin risk groups.`}
            asOf={formatTime(overview.summary.lastUpdated)}
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {overview.risks.map((risk) => (
              <CareGapCard
                key={risk.label}
                headline={`${risk.count} ${risk.label.toLowerCase()}`}
                detail={`${risk.clock} · ${risk.ownerSummary}`}
                status={risk.status}
                action={{ label: risk.actionLabel, href: risk.href }}
              />
            ))}
          </div>
        )}
      </Section>

      <TrustSignal
        headline="Overview current."
        detail={`${overview.summary.totalActiveIeps} active plans · ${overview.summary.totalStudents} students · audit-backed queues`}
        asOf={formatTime(overview.summary.lastUpdated)}
      />
    </PageShell>
  );
}

function AdminActionRow({ row }: { row: AdminDecisionRow }) {
  // Slot mapping (same anatomy as every other queue row in the app):
  //   subject    — the decision (e.g. "Review PWN")
  //   context    — ONE disambiguator: the student name. Owner + reason were
  //                creating a comma-soup line that read like a console log.
  //                If the admin needs the case manager or the reason, they
  //                drill in — the row's job is to triage, not enumerate.
  //   timeState  — the clock (e.g. "Today", "Apr 11", "5 days overdue")
  //   action     — the verb; arrow added by RowFrame, never blue
  return (
    <ActionRow
      tone={toneFromStatus(row.status)}
      subject={row.decision}
      context={row.student}
      timeState={row.clock}
      href={row.action.href}
      actionLabel={row.action.label.replace(/\s*→$/, "")}
    />
  );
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
