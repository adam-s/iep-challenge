import { redirect } from "next/navigation";
import { getActiveTenantId } from "@/db/queries/tenant";
import { getActingPersona } from "@/lib/rights/persona";
import { getNow } from "@/lib/clock/now";
import {
  listActiveIaesPlacements,
  listPendingMdrs,
  listRecentRestraints,
} from "@/db/queries/discipline";
import {
  CareGapCard,
  PageHeader,
  PageShell,
  TrackBoardRow,
  type Acuity,
} from "@/components/primitives";
import { RestraintAckButton } from "./RestraintAckButton";
import { IaesCloseButton } from "./IaesCloseButton";

const IAES_CIRCUMSTANCE_LABEL: Record<string, string> = {
  weapons: "Weapons (§300.530(g)(1))",
  drugs: "Drugs (§300.530(g)(2))",
  serious_bodily_injury: "Serious bodily injury (§300.530(g)(3))",
};

export default async function DisciplineBoardPage() {
  const persona = await getActingPersona();
  if (persona.kind === "family") redirect("/family");
  if (persona.kind !== "administrator" && persona.kind !== "case_manager") {
    redirect("/");
  }

  const tenantId = await getActiveTenantId();
  const asOf = await getNow();
  const [pendingMdrs, activeIaes, recentRestraints] = await Promise.all([
    listPendingMdrs(tenantId),
    listActiveIaesPlacements(tenantId, asOf),
    listRecentRestraints(tenantId, asOf, 7),
  ]);

  const empty =
    pendingMdrs.length === 0 &&
    activeIaes.length === 0 &&
    recentRestraints.length === 0;

  return (
    <PageShell density="compact">
      <PageHeader
        eyebrow={`Discipline board · ${asOf.toLocaleDateString("en-US", {
          weekday: "long",
          month: "short",
          day: "numeric",
        })}`}
        title={
          empty ? "No active discipline obligations." : "Discipline obligations"
        }
        description="§300.530 manifestation determinations, IAES placements, and 19 TAC §89.1053 restraint documentation."
      />

      {empty ? (
        <CareGapCard
          headline="Nothing pending"
          detail="No outstanding manifestation determinations, active IAES placements, or restraint incidents in the past 7 days."
          status="ok"
          action={{ label: "Back to today", href: "/today" }}
        />
      ) : null}

      {pendingMdrs.length > 0 ? (
        <section aria-labelledby="mdr-heading" className="space-y-1">
          <h2
            id="mdr-heading"
            className="text-title font-heading text-fg-default"
          >
            Manifestation determinations · pending ({pendingMdrs.length})
          </h2>
          <div className="overflow-hidden rounded-lg border border-border-hairline bg-bg-surface">
            {pendingMdrs.map((r) => {
              const deadline = new Date(r.deadlineAt + "T00:00:00Z");
              const daysUntil = Math.floor(
                (deadline.getTime() - asOf.getTime()) / 86_400_000,
              );
              const acuity: Acuity =
                daysUntil < 0 ? "overdue" : daysUntil <= 2 ? "warning" : "info";
              const signal =
                daysUntil < 0
                  ? `MDR deadline missed by ${Math.abs(daysUntil)} day${Math.abs(daysUntil) === 1 ? "" : "s"}`
                  : `MDR due in ${daysUntil} day${daysUntil === 1 ? "" : "s"}`;
              return (
                <TrackBoardRow
                  key={r.id}
                  name={r.studentName}
                  identifier={`Decision ${r.placementChangeDecisionAt}`}
                  acuity={acuity}
                  primarySignal={signal}
                  los={`Deadline ${r.deadlineAt}`}
                  href={`/discipline/${r.id}`}
                  verb="Sign manifestation"
                />
              );
            })}
          </div>
        </section>
      ) : null}

      {activeIaes.length > 0 ? (
        <section aria-labelledby="iaes-heading" className="space-y-1">
          <h2
            id="iaes-heading"
            className="text-title font-heading text-fg-default"
          >
            IAES placements · active ({activeIaes.length})
          </h2>
          <ul className="divide-y divide-border-hairline overflow-hidden rounded-lg border border-border-hairline bg-bg-surface">
            {activeIaes.map((r) => {
              const end = new Date(r.endDate + "T00:00:00Z");
              const daysUntilEnd = Math.floor(
                (end.getTime() - asOf.getTime()) / 86_400_000,
              );
              return (
                <li
                  key={r.id}
                  className="flex flex-wrap items-baseline gap-3 px-4 py-3"
                >
                  <span className="text-body font-medium text-fg-default">
                    {r.studentName}
                  </span>
                  <span className="text-label text-fg-muted">
                    {IAES_CIRCUMSTANCE_LABEL[r.specialCircumstance] ??
                      r.specialCircumstance}
                  </span>
                  <span className="font-numeric text-label text-fg-muted">
                    {r.startDate} → {r.endDate} ({daysUntilEnd}d left)
                  </span>
                  {r.stayPutActive ? (
                    <span className="rounded-sm bg-status-warning-surface px-1.5 py-0.5 text-label text-status-warning-fg">
                      Stay-put active
                    </span>
                  ) : null}
                  <span className="ml-auto">
                    <IaesCloseButton iaesId={r.id} defaultDate={r.endDate} />
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {recentRestraints.length > 0 ? (
        <section aria-labelledby="restraint-heading" className="space-y-1">
          <h2
            id="restraint-heading"
            className="text-title font-heading text-fg-default"
          >
            Restraint incidents · past 7 days ({recentRestraints.length})
          </h2>
          <ul className="divide-y divide-border-hairline overflow-hidden rounded-lg border border-border-hairline bg-bg-surface">
            {recentRestraints.map((r) => (
              <li key={r.id} className="space-y-1 px-4 py-3">
                <div className="flex flex-wrap items-baseline gap-3">
                  <span className="text-body font-medium text-fg-default">
                    {r.studentName}
                  </span>
                  <span className="font-numeric text-label text-fg-muted">
                    {r.occurredAt.toLocaleString("en-US", {
                      month: "short",
                      day: "numeric",
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </span>
                  {r.parentNotifiedAt ? (
                    <span className="text-label text-status-ok-fg">
                      Parent notified
                    </span>
                  ) : (
                    <span className="text-label text-status-overdue-fg">
                      Parent notice missing
                    </span>
                  )}
                  {r.teaFormatDocumented ? (
                    <span className="text-label text-status-ok-fg">
                      TEA format documented
                    </span>
                  ) : (
                    <span className="ml-auto">
                      <RestraintAckButton
                        restraintId={r.id}
                        needsParentNotice={!r.parentNotifiedAt}
                      />
                    </span>
                  )}
                </div>
                <p className="text-label text-fg-muted">{r.description}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </PageShell>
  );
}
