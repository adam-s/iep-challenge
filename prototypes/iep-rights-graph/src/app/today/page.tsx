import { redirect } from "next/navigation";
import Link from "next/link";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getActiveTenantId } from "@/db/queries/tenant";
import { getTodayBrief } from "@/db/queries/today";
import { getActingPersona } from "@/lib/rights/persona";
import { DailyBriefBoard } from "@/components/today/DailyBriefBoard";

export default async function TodayPage() {
  const tenantId = await getActiveTenantId();
  const persona = await getActingPersona();

  // Guardians don't get a daily brief — bounce them to their child page.
  if (persona.kind === "guardian") {
    redirect("/students");
  }

  const brief = await getTodayBrief({ tenantId, persona });

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <div className="space-y-1">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">
          Today · {persona.kind.replace(/_/g, " ")}
        </p>
        <h2 className="text-2xl font-semibold tracking-tight">
          {persona.displayName}
        </h2>
        <p className="text-sm text-muted-foreground">
          Lessons in your scope today, with each enrolled student&apos;s supports
          matched to lesson demands.
        </p>
      </div>

      {brief.lessons.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Nothing on deck</CardTitle>
            <CardDescription>
              {brief.emptyReason ?? "No lessons scheduled in your scope today."}
            </CardDescription>
          </CardHeader>
          <CardContent className="text-sm">
            <Link
              href="/graph"
              className="underline-offset-2 hover:underline"
            >
              Open the graph explorer →
            </Link>
          </CardContent>
        </Card>
      ) : (
        <DailyBriefBoard brief={brief} />
      )}
    </main>
  );
}

// Persona swap should always re-render this server component.
export const dynamic = "force-dynamic";
