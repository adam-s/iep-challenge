import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq, sql } from "drizzle-orm";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getDb } from "@/db/client";
import { meetings } from "@/db/schema";
import { getActiveTenantId } from "@/db/queries/tenant";
import { getArdById } from "@/db/queries/ards";
import { SCENARIOS_BY_SLUG } from "@/db/seed/scenarios";
import { StateChartView } from "@/components/viz/StateChartView";
import { MACHINE_LEGAL_ANCHOR } from "@/lib/viz/machines-registry";
import { ScenarioControls } from "./ScenarioControls";

export const dynamic = "force-dynamic";

export default async function ScenarioPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const scenario = SCENARIOS_BY_SLUG[slug];
  if (!scenario) notFound();

  const tenantId = await getActiveTenantId();
  const db = getDb();
  const [m] = await db
    .select({ id: meetings.id })
    .from(meetings)
    .where(
      and(
        eq(meetings.tenantId, tenantId),
        sql`${meetings.metadata}->>'scenarioSlug' = ${slug}`,
      ),
    )
    .limit(1);
  if (!m) notFound();
  const ard = await getArdById(tenantId, m.id);
  if (!ard) notFound();

  const stepsPlayed = ard.trajectory.length;
  const totalSteps = scenario.steps.length;
  const eventsCommitted = ard.events.length;

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <Link
            href="/scenarios"
            className="text-xs text-muted-foreground underline-offset-2 hover:underline"
          >
            ← All scenarios
          </Link>
          <h2 className="text-2xl font-semibold tracking-tight">{scenario.title}</h2>
          <p className="text-sm text-muted-foreground">{scenario.description}</p>
          <p className="text-xs font-mono text-muted-foreground">
            {MACHINE_LEGAL_ANCHOR["ard-lifecycle"]}
          </p>
        </div>
        <ScenarioControls slug={slug} canPlay={eventsCommitted < totalSteps} />
      </div>

      <div className="flex flex-col gap-4 2xl:flex-row 2xl:items-start">
        <Card className="flex-1 min-w-0">
          <CardHeader>
            <CardTitle className="text-base">Lifecycle chart</CardTitle>
            <CardDescription>
              Current state: <span className="font-mono">{ard.currentState}</span>
              {" · "}
              {stepsPlayed} transition{stepsPlayed === 1 ? "" : "s"} fired
            </CardDescription>
          </CardHeader>
          <CardContent>
            <StateChartView
              subject={{
                kind: "state-chart",
                id: `ard-lifecycle:${ard.meetingId}`,
                label: scenario.title,
                machineId: "ard-lifecycle",
                currentState: ard.currentState,
                trajectory: ard.trajectory.map((t) => ({
                  event: t.event,
                  from: t.from,
                  to: t.to,
                  at: t.at,
                  actorPersonId: t.actorPersonId,
                })),
                legalAnchor: MACHINE_LEGAL_ANCHOR["ard-lifecycle"],
              }}
            />
          </CardContent>
        </Card>

        <Card className="w-full shrink-0 2xl:w-[320px]">
          <CardHeader>
            <CardTitle className="text-base">Steps</CardTitle>
            <CardDescription>
              {eventsCommitted} of {totalSteps} audit events committed
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <ol className="space-y-2">
              {scenario.steps.map((step, idx) => {
                const status =
                  idx < eventsCommitted
                    ? "fired"
                    : idx === eventsCommitted
                      ? "next"
                      : "pending";
                return (
                  <li
                    key={idx}
                    className={
                      "rounded border px-3 py-2 " +
                      (status === "fired"
                        ? "border-primary/40 bg-primary/5"
                        : status === "next"
                          ? "border-amber-400/60 bg-amber-50 dark:bg-amber-950/30"
                          : "border-muted bg-muted/30 text-muted-foreground")
                    }
                  >
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-mono">{idx + 1}.</span>
                      <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                        {status}
                      </span>
                      <span className="ml-auto font-mono text-[10px] text-muted-foreground">
                        {step.event.action}
                      </span>
                    </div>
                    <div className="mt-1 text-sm">{step.title}</div>
                    {step.note ? (
                      <div className="mt-1 text-xs italic text-muted-foreground">
                        {step.note}
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ol>
          </CardContent>
        </Card>
      </div>

      {ard.ignored.length > 0 ? (
        <Card className="border-amber-400/60">
          <CardHeader>
            <CardTitle className="text-base">Guards rejected</CardTitle>
            <CardDescription>
              These audit events fired against the DB but the machine&apos;s guards
              refused them. The chart stays where it was — that&apos;s the legal
              behavior we want.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {ard.ignored.map((ig, i) => (
              <div key={i} className="rounded border bg-muted/40 px-3 py-2">
                <div className="font-mono text-xs">{ig.action}</div>
                <div className="text-xs text-muted-foreground">{ig.reason}</div>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Legal anchors</CardTitle>
        </CardHeader>
        <CardContent className="space-y-1 text-xs font-mono text-muted-foreground">
          {scenario.legalNotes.map((n) => (
            <div key={n}>{n}</div>
          ))}
        </CardContent>
      </Card>
    </main>
  );
}
