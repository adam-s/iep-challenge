import {
  ActionRow,
  Body,
  CareGapCard,
  Caption,
  PageHeader,
  PageShell,
  RowList,
  Section,
  TrustSignal,
} from "@/components/primitives";
import {
  getCaseManagerOverview,
  type CaseManagerDecisionRow,
} from "@/db/queries/case-manager-overview";
import { getActiveTenantId } from "@/db/queries/tenant";
import type { ActingPersona } from "@/types/graph";
import { getNow } from "@/lib/clock/now";
import { toneFromStatus } from "@/components/primitives";

export async function CaseManagerOverview({ persona }: { persona: ActingPersona }) {
  const tenantId = await getActiveTenantId();
  const today = await getNow();
  const overview = await getCaseManagerOverview(tenantId, persona, today);

  return (
    <PageShell>
      <PageHeader
        eyebrow={`${greeting(today)} · ${persona.displayName}`}
        title={overview.summary.headline}
        description="Today&apos;s stewardship — returned drafts, ARDs this week, overdue reviews, and the families and goals owed your follow-through."
      />

      <Section
        title="Today&apos;s stewardship"
        description="Ranked by what moves a plan, meeting, or notice forward first."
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
              headline="Nothing waiting on you."
              detail={`${overview.summary.caseloadCount} student${overview.summary.caseloadCount === 1 ? "" : "s"} on your panel · no overdue decisions`}
              asOf={formatTime(overview.summary.lastUpdated)}
            />
          </div>
        ) : (
          <RowList ariaLabel="Today's stewardship">
            {overview.decisions.map((row) => (
              <DecisionRow key={row.id} row={row} />
            ))}
          </RowList>
        )}
      </Section>

      <Section
        title="Watch list"
        description="Groups to keep an eye on before they need a decision."
      >
        {overview.risks.length === 0 ? (
          <TrustSignal
            headline="No watch-list items."
            detail="No transition cohorts, triennials, or week-out ARDs are queued."
            asOf={formatTime(overview.summary.lastUpdated)}
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {overview.risks.map((risk) => (
              <CareGapCard
                key={risk.label}
                headline={`${risk.count} ${risk.label.toLowerCase()}`}
                detail={risk.clock}
                status={risk.status}
                action={{ label: risk.actionLabel, href: risk.href }}
              />
            ))}
          </div>
        )}
      </Section>

      <TrustSignal
        headline="Panel current."
        detail={`${overview.summary.caseloadCount} students · ${overview.summary.onTrackCount} on track`}
        asOf={formatTime(overview.summary.lastUpdated)}
      />
    </PageShell>
  );
}

function DecisionRow({ row }: { row: CaseManagerDecisionRow }) {
  // Context is ONE disambiguator: the student. The reason — often a long
  // sentence with regulatory citations — was inflating the second line into
  // a paragraph and competing with the decision itself. The reason resurfaces
  // when the user drills in; the row stays scannable.
  return (
    <ActionRow
      tone={toneFromStatus(row.status)}
      subject={row.decision}
      context={row.student}
      timeState={row.clock}
      href={row.action.href}
      actionLabel={row.action.label}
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

// Suppress unused-import warnings while the migration cleans up: Body is
// re-exported for future use by sibling helpers on this page. Keep the
// import explicit so route authors see the primitive surface.
void Body;
