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

export const dynamic = "force-dynamic";

export default async function ArdsPage() {
  const tenantId = await getActiveTenantId();
  const ards = await listArds(tenantId);

  return (
    <main className="flex flex-1 flex-col gap-4 p-6">
      <div className="space-y-1">
        <h2 className="text-2xl font-semibold tracking-tight">
          ARDs — {ards.length} meeting{ards.length === 1 ? "" : "s"}
        </h2>
        <p className="text-sm text-muted-foreground">
          Current state is derived by replaying each meeting&apos;s audit-event
          chain through the ARD lifecycle machine. The chart on each detail
          page renders that trajectory live.
        </p>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card">
        <table className="w-full text-left text-sm">
          <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
            <tr>
              <th className="px-3 py-2 font-medium">Student</th>
              <th className="px-3 py-2 font-medium">Subtype</th>
              <th className="px-3 py-2 font-medium">Current state</th>
              <th className="px-3 py-2 font-medium">Transitions</th>
              <th className="px-3 py-2 font-medium">Guards rejected</th>
              <th className="px-3 py-2 font-medium">Scenario</th>
            </tr>
          </thead>
          <tbody>
            {ards.map((a) => (
              <tr key={a.meetingId} className="border-t">
                <td className="px-3 py-2">
                  <Link
                    href={`/ards/${a.meetingId}`}
                    className="font-medium underline-offset-2 hover:underline"
                  >
                    {a.studentName}
                  </Link>
                </td>
                <td className="px-3 py-2 font-mono text-xs text-muted-foreground">
                  {a.subtype}
                </td>
                <td className="px-3 py-2">
                  <span className="rounded-full bg-muted px-2 py-0.5 font-mono text-[11px]">
                    {a.currentState}
                  </span>
                </td>
                <td className="px-3 py-2 tabular-nums text-muted-foreground">
                  {a.trajectoryLength}
                </td>
                <td className="px-3 py-2 tabular-nums text-muted-foreground">
                  {a.ignoredCount}
                </td>
                <td className="px-3 py-2 text-xs text-muted-foreground">
                  {a.scenarioSlug ? (
                    <Link
                      href={`/scenarios/${a.scenarioSlug}`}
                      className="font-mono underline-offset-2 hover:underline"
                    >
                      {a.scenarioSlug}
                    </Link>
                  ) : (
                    <span>—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {ards.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">No ARDs yet</CardTitle>
            <CardDescription>
              Run <code className="font-mono">npm run db:seed</code> to populate
              the twelve real-world scenarios.
            </CardDescription>
          </CardHeader>
          <CardContent />
        </Card>
      ) : null}
    </main>
  );
}
