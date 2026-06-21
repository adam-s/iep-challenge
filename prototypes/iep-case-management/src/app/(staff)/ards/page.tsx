import { redirect } from "next/navigation";
import {
  Body,
  Caption,
  PageHeader,
  PageShell,
  Panel,
  RowList,
  Section,
  TrackBoardRow,
  type Acuity,
} from "@/components/primitives";
import { getActiveTenantId } from "@/db/queries/tenant";
import { getActingPersona } from "@/lib/rights/persona";
import { getNow } from "@/lib/clock/now";
import {
  ardBandLabel,
  listArds,
  prettyArdSubtype,
  type ArdBand,
} from "@/db/queries/ards";

const BAND_ORDER: ArdBand[] = ["overdue", "this_week", "next_week", "later"];

export default async function ArdsListPage() {
  const persona = await getActingPersona();
  if (persona.kind === "family") redirect("/family");

  const tenantId = await getActiveTenantId();
  const now = await getNow();
  const rows = await listArds(tenantId, persona, now);

  const byBand = new Map<ArdBand, typeof rows>();
  for (const r of rows) {
    if (r.band === "held") continue;
    const arr = byBand.get(r.band) ?? [];
    arr.push(r);
    byBand.set(r.band, arr);
  }

  const total = rows.filter((r) => r.band !== "held").length;
  const overdue = byBand.get("overdue")?.length ?? 0;

  return (
    <PageShell density="compact">
      <PageHeader
        eyebrow="ARD meetings"
        title={headline(total, overdue)}
      />

      {total === 0 ? (
        <Panel>
          <Body muted>No ARD meetings on the horizon for your scope.</Body>
        </Panel>
      ) : (
        <div className="space-y-6">
          {BAND_ORDER.map((band) => {
            const items = byBand.get(band) ?? [];
            if (items.length === 0) return null;
            return (
              <Section
                key={band}
                title={ardBandLabel(band)}
                action={<Caption numeric>{items.length}</Caption>}
                bodyClassName="p-0"
              >
                <RowList ariaLabel={ardBandLabel(band)}>
                  {items.map((r) => {
                    const acuity: Acuity =
                      r.band === "overdue"
                        ? "overdue"
                        : r.band === "this_week"
                          ? "warning"
                          : "info";
                    const studentName =
                      r.studentPreferredName ?? r.studentName;
                    return (
                      <TrackBoardRow
                        key={r.meetingId}
                        name={studentName}
                        identifier={prettyArdSubtype(r.subtype)}
                        acuity={acuity}
                        primarySignal={primarySignal(r.scheduledAt, r.daysUntil)}
                        href={`/ards/${r.meetingId}`}
                        verb="Open"
                      />
                    );
                  })}
                </RowList>
              </Section>
            );
          })}
        </div>
      )}
    </PageShell>
  );
}

function headline(total: number, overdue: number): string {
  if (total === 0) return "No upcoming ARDs.";
  if (overdue > 0) {
    return overdue === 1
      ? "1 ARD needs scheduling or attention."
      : `${overdue} ARDs need scheduling or attention.`;
  }
  return total === 1 ? "1 upcoming ARD." : `${total} upcoming ARDs.`;
}

function primarySignal(scheduledAt: Date | null, daysUntil: number | null): string {
  if (scheduledAt == null) return "Not scheduled";
  if (daysUntil == null) return formatDate(scheduledAt);
  if (daysUntil < 0)
    return `Was ${formatDate(scheduledAt)} (${Math.abs(daysUntil)}d ago)`;
  if (daysUntil === 0) return `Today · ${formatDate(scheduledAt)}`;
  if (daysUntil <= 7)
    return `${formatDate(scheduledAt)} · in ${daysUntil} day${daysUntil === 1 ? "" : "s"}`;
  return formatDate(scheduledAt);
}

function formatDate(d: Date): string {
  return d.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}
