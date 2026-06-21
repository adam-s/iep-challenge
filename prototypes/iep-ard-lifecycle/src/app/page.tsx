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
import {
  type ARDTopLevelState,
  topLevelState,
} from "@/lib/machines/ard-lifecycle";

const STATE_ORDER: ARDTopLevelState[] = [
  "proposed",
  "notice_pending",
  "in_meeting",
  "reconciled",
  "recess_pending",
  "adjourned_recording",
  "forced_implementation",
  "finalized",
];

export const dynamic = "force-dynamic";

export default async function OverviewPage() {
  let ards: Awaited<ReturnType<typeof listArds>> = [];
  let seedError: string | null = null;
  try {
    const tenantId = await getActiveTenantId();
    ards = await listArds(tenantId);
  } catch (err) {
    seedError = err instanceof Error ? err.message : String(err);
  }

  const counts: Record<ARDTopLevelState, number> = Object.fromEntries(
    STATE_ORDER.map((s) => [s, 0]),
  ) as Record<ARDTopLevelState, number>;
  for (const a of ards) {
    const top = topLevelState(a.currentState);
    counts[top] = (counts[top] ?? 0) + 1;
  }

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <div className="space-y-1">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">
          Texas Admission, Review, and Dismissal — 19 TAC §89.1050 · 34 CFR §300.321 · §300.324(a)(4)
        </p>
        <h2 className="text-2xl font-semibold tracking-tight">
          ARD lifecycle — {ards.length} meeting{ards.length === 1 ? "" : "s"}
        </h2>
        <p className="text-sm text-muted-foreground">
          State counts derived by replaying each meeting&apos;s audit-event chain
          through the lifecycle machine. Click any tile to filter (coming
          soon) or browse <Link href="/ards" className="underline-offset-2 hover:underline">all ARDs</Link>.
        </p>
      </div>

      {seedError ? (
        <Card className="border-amber-400/60">
          <CardHeader>
            <CardTitle className="text-base">Database not seeded</CardTitle>
            <CardDescription>{seedError}</CardDescription>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Run <code className="font-mono">npm run db:reset &amp;&amp; npm run db:migrate &amp;&amp; npm run db:seed</code>.
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {STATE_ORDER.map((state) => (
          <Card key={state}>
            <CardHeader className="pb-2">
              <CardDescription className="font-mono text-xs">{state}</CardDescription>
              <CardTitle className="text-3xl font-semibold tabular-nums">
                {counts[state]}
              </CardTitle>
            </CardHeader>
          </Card>
        ))}
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <Link href="/ards" className="group">
          <Card className="transition-colors group-hover:border-primary">
            <CardHeader>
              <CardTitle className="text-base">Browse ARDs</CardTitle>
              <CardDescription>
                Every meeting + its current state from replay.
              </CardDescription>
            </CardHeader>
          </Card>
        </Link>
        <Link href="/scenarios" className="group">
          <Card className="transition-colors group-hover:border-primary">
            <CardHeader>
              <CardTitle className="text-base">Run scenarios</CardTitle>
              <CardDescription>
                Twelve real-world ARD paths. Play any one step-by-step.
              </CardDescription>
            </CardHeader>
          </Card>
        </Link>
        <Link href="/machine" className="group">
          <Card className="transition-colors group-hover:border-primary">
            <CardHeader>
              <CardTitle className="text-base">Bare state chart</CardTitle>
              <CardDescription>
                The machine itself — states, events, guards, legal anchors.
              </CardDescription>
            </CardHeader>
          </Card>
        </Link>
      </div>
    </main>
  );
}
