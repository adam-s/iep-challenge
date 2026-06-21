import Link from "next/link";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  listMissingNotices,
  listOverdueIeps,
  listServicesWithZeroSessions,
  summarizeCompliance,
} from "@/db/queries/compliance";
import { getActiveTenantId } from "@/db/queries/tenant";

export default async function CompliancePage() {
  const tenantId = await getActiveTenantId();
  const [summary, overdue, missing, zero] = await Promise.all([
    summarizeCompliance(tenantId),
    listOverdueIeps(tenantId),
    listMissingNotices(tenantId),
    listServicesWithZeroSessions(tenantId),
  ]);

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <div className="space-y-1">
        <h2 className="text-2xl font-semibold tracking-tight">Compliance</h2>
        <p className="text-sm text-muted-foreground">
          Read-only signal derived from temporal edges + obligations. No fixes
          available from this surface; this is diagnostic.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Tile
          label="Annual review overdue"
          value={summary.overdueIepCount}
          highlight={summary.overdueIepCount > 0}
        />
        <Tile
          label="Missing acknowledgments"
          value={summary.missingNoticeCount}
          highlight={summary.missingNoticeCount > 0}
        />
        <Tile
          label="Services w/ zero sessions"
          value={summary.zeroSessionServiceCount}
          highlight={summary.zeroSessionServiceCount > 0}
        />
        <Tile label="Active IEP versions" value={summary.totalActiveIeps} />
      </div>

      <Tabs defaultValue="overdue">
        <TabsList>
          <TabsTrigger value="overdue">
            Overdue ({overdue.length})
          </TabsTrigger>
          <TabsTrigger value="notices">
            Missing notices ({missing.length})
          </TabsTrigger>
          <TabsTrigger value="services">
            Zero-session services ({zero.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overdue" className="space-y-2">
          {overdue.length === 0 && (
            <p className="text-sm text-muted-foreground">All caught up.</p>
          )}
          {overdue.map((r) => (
            <Card key={r.iepVersionId}>
              <CardHeader>
                <CardTitle className="text-base">
                  <Link
                    href={`/students/${r.studentId}`}
                    className="underline-offset-2 hover:underline"
                  >
                    {r.studentName}
                  </Link>
                </CardTitle>
                <CardDescription>
                  Annual review due{" "}
                  {new Date(r.annualReviewDueAt!).toLocaleDateString()} · {r.daysOverdue}{" "}
                  days ago
                </CardDescription>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                <Link
                  href={`/ieps/${r.iepVersionId}`}
                  className="underline-offset-2 hover:underline"
                >
                  IEP version effective{" "}
                  {new Date(r.effectiveAt).toLocaleDateString()} →
                </Link>
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="notices" className="space-y-2">
          {missing.length === 0 && (
            <p className="text-sm text-muted-foreground">
              Every responsible person has acknowledged.
            </p>
          )}
          {missing.map((r, i) => (
            <Card key={`${r.recipientId}-${r.iepVersionId}-${i}`}>
              <CardHeader>
                <CardTitle className="text-base font-medium">
                  {r.recipientName}{" "}
                  <span className="text-xs text-muted-foreground">
                    has not acknowledged
                  </span>
                </CardTitle>
                <CardDescription>
                  for{" "}
                  <Link
                    href={`/students/${r.studentId}`}
                    className="underline-offset-2 hover:underline"
                  >
                    {r.studentName}
                  </Link>
                  &apos;s IEP{" "}
                  <Link
                    href={`/ieps/${r.iepVersionId}/notify`}
                    className="underline-offset-2 hover:underline"
                  >
                    (recipients →)
                  </Link>
                </CardDescription>
              </CardHeader>
              {r.responsibilityRef && (
                <CardContent className="text-xs text-muted-foreground">
                  Source: <code className="font-mono">{r.responsibilityRef}</code>
                </CardContent>
              )}
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="services" className="space-y-2">
          {zero.length === 0 && (
            <p className="text-sm text-muted-foreground">
              Every service has at least one session.
            </p>
          )}
          {zero.map((s) => (
            <Card key={s.serviceId}>
              <CardHeader>
                <CardTitle className="text-base font-medium">
                  {s.serviceType.replace(/_/g, " ")}
                </CardTitle>
                <CardDescription>
                  for{" "}
                  <Link
                    href={`/students/${s.studentId}`}
                    className="underline-offset-2 hover:underline"
                  >
                    {s.studentName}
                  </Link>
                  {s.minutesPlanned ? ` · ${s.minutesPlanned} min planned` : ""}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Badge variant="outline">no sessions logged</Badge>
              </CardContent>
            </Card>
          ))}
        </TabsContent>
      </Tabs>
    </main>
  );
}

function Tile({
  label,
  value,
  highlight,
}: {
  label: string;
  value: number;
  highlight?: boolean;
}) {
  return (
    <Card className={highlight ? "border-amber-400" : undefined}>
      <CardHeader className="pb-2">
        <CardDescription>{label}</CardDescription>
        <CardTitle className="text-3xl font-semibold">{value}</CardTitle>
      </CardHeader>
    </Card>
  );
}
