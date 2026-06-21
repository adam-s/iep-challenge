import { Page, PageBody, PageHeader } from "@/components/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { InitialsAvatar } from "@/components/ui/initials-avatar";
import { MeterBar } from "@/components/ui/meter-bar";
import { Num } from "@/components/ui/num";
import { PersonName } from "@/components/ui/person-name";
import { Row } from "@/components/ui/row";
import { SectionLabel } from "@/components/ui/section";
import { StatCard } from "@/components/ui/stat-card";
import { Timestamp } from "@/components/ui/timestamp";
import { cn } from "@/lib/utils";
import {
  assigneeLoad,
  dashboardMetrics,
  flightDonut,
  people,
  reviewQueue,
} from "@/lib/sample/views";

// Literal chart-token classes — Tailwind only generates utilities it sees as full
// strings, so a `bg-chart-${n}` template would never compile. The conic-gradient
// below reads the CSS var directly (inline style), which needs no scanning.
const CHART_BG: Record<number, string> = {
  1: "bg-chart-1",
  2: "bg-chart-2",
  3: "bg-chart-3",
  4: "bg-chart-4",
  5: "bg-chart-5",
};

// Dashboard view — a PM overview: KPI StatCards, a "projects in flight" donut, an
// assignee-load panel (MeterBars), and a review queue. The donut is a CSS
// conic-gradient over the editorial chart tokens (chart-1..4) — no raw color, no
// chart dependency. Server Component.
export default function DashboardView() {
  const donutTotal = flightDonut.reduce((s, d) => s + d.value, 0);
  const maxLoad = Math.max(...assigneeLoad.map((a) => a.open));

  // Build the conic-gradient stops from cumulative shares — purely functional
  // (each offset is the sum of preceding segments), no running mutation.
  const stops = flightDonut
    .map((s, i) => {
      const offset = flightDonut.slice(0, i).reduce((sum, d) => sum + d.value, 0);
      const start = (offset / donutTotal) * 100;
      const end = ((offset + s.value) / donutTotal) * 100;
      return `var(--chart-${s.chart}) ${start}% ${end}%`;
    })
    .join(", ");

  return (
    <Page>
      <PageHeader
        eyebrow="Views · Dashboard"
        title="Project overview"
        description="The week at a glance — what's in flight, what's at risk, and who's carrying load."
      />
      <PageBody>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {dashboardMetrics.map((m) => (
            <StatCard key={m.label} label={m.label} value={m.value} sub={m.sub} tone={m.tone ?? "default"} accent={m.label === "In flight"} />
          ))}
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Projects in flight — donut */}
          <Card>
            <CardHeader>
              <CardTitle>Projects in flight</CardTitle>
            </CardHeader>
            <CardContent className="flex items-center gap-6">
              <div className="relative size-36 shrink-0" aria-hidden>
                <div className="size-full rounded-full" style={{ background: `conic-gradient(${stops})` }} />
                <div className="absolute inset-0 m-auto flex size-20 flex-col items-center justify-center rounded-full bg-card">
                  <Num variant="stat">{donutTotal}</Num>
                  <span className="text-micro text-muted-foreground">in flight</span>
                </div>
              </div>
              <ul className="min-w-0 flex-1 space-y-2">
                {flightDonut.map((s) => (
                  <li key={s.label} className="flex items-center gap-2 text-label">
                    <span aria-hidden className={cn("size-2.5 rounded-sm", CHART_BG[s.chart])} />
                    <span className="flex-1 text-muted-foreground">{s.label}</span>
                    <Num variant="meta" className="text-foreground">{s.value}</Num>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          {/* Load by assignee — meter bars */}
          <Card>
            <CardHeader>
              <CardTitle>Open work by assignee</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {assigneeLoad.map((a) => {
                const person = people[a.id];
                return (
                  <div key={a.id} className="flex items-center gap-3">
                    <InitialsAvatar initials={person.initials} size="xs" muted />
                    <PersonName tone="secondary" className="w-24 shrink-0 truncate text-label">{person.name}</PersonName>
                    <MeterBar value={a.open} max={maxLoad} status="ok" className="flex-1" />
                    <Num variant="meta" className="w-6 text-right text-foreground">{a.open}</Num>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>

        {/* Review queue */}
        <section className="space-y-3">
          <SectionLabel>Waiting on your review</SectionLabel>
          <div className="overflow-hidden rounded-xl ring-1 ring-foreground/10">
            {reviewQueue.map((r) => {
              const owner = people[r.ownerId];
              return (
                <Row key={r.id} interactive={false} className="last:border-b-0">
                  <InitialsAvatar initials={owner.initials} size="sm" muted />
                  <div className="min-w-0 flex-1">
                    <span className="block truncate text-body font-medium text-foreground">{r.title}</span>
                    <PersonName tone="secondary" className="text-label">{owner.name}</PersonName>
                  </div>
                  <Timestamp className="ml-auto">{r.when}</Timestamp>
                </Row>
              );
            })}
          </div>
        </section>
      </PageBody>
    </Page>
  );
}
