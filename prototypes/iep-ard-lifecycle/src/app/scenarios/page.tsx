import Link from "next/link";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getActiveTenantId } from "@/db/queries/tenant";
import { listArds } from "@/db/queries/ards";
import { SCENARIOS, SCENARIOS_BY_SLUG } from "@/db/seed/scenarios";

export const dynamic = "force-dynamic";

export default async function ScenariosPage() {
  const tenantId = await getActiveTenantId();
  const ards = await listArds(tenantId);

  // Index ards by scenario slug for quick lookup.
  const ardsBySlug = new Map(
    ards.filter((a) => a.scenarioSlug).map((a) => [a.scenarioSlug!, a]),
  );

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <div className="space-y-1">
        <h2 className="text-2xl font-semibold tracking-tight">
          Scenarios — twelve real-world ARDs
        </h2>
        <p className="text-sm text-muted-foreground">
          Each scenario is a meeting + an audit-event chain that walks the
          ARD lifecycle machine to a specific terminal state. Click into a
          scenario to play it one step at a time and watch the chart light up.
        </p>
      </div>

      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {SCENARIOS.map((s) => {
          const ard = ardsBySlug.get(s.slug);
          const stepsPlayed = ard?.trajectoryLength ?? 0;
          const totalSteps = s.steps.length;
          return (
            <Link
              key={s.slug}
              href={`/scenarios/${s.slug}`}
              className="group focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 rounded-lg"
            >
              <Card className="h-full transition-colors group-hover:border-primary">
                <CardHeader>
                  <div className="flex items-center justify-between gap-2 text-xs uppercase tracking-wide text-muted-foreground">
                    <span>{s.subtype.replace(/_/g, " ")}</span>
                    {ard ? (
                      <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-mono normal-case tracking-normal">
                        {ard.currentState}
                      </span>
                    ) : null}
                  </div>
                  <CardTitle className="text-base">{s.title}</CardTitle>
                  <CardDescription>{s.description}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2 text-xs text-muted-foreground">
                  <div className="flex items-center justify-between">
                    <span>Steps played</span>
                    <span className="tabular-nums">
                      {ard ? `${stepsPlayed} / ${totalSteps}` : `0 / ${totalSteps}`}
                    </span>
                  </div>
                  {s.legalNotes.length > 0 ? (
                    <ul className="space-y-1">
                      {s.legalNotes.slice(0, 2).map((n) => (
                        <li key={n} className="font-mono text-[10px]">
                          {n}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>

      <p className="text-xs text-muted-foreground">
        {SCENARIOS.length} scenarios, {SCENARIOS.reduce((acc, s) => acc + s.steps.length, 0)}{" "}
        seeded audit events. {SCENARIOS_BY_SLUG ? null : null}
      </p>
    </main>
  );
}
