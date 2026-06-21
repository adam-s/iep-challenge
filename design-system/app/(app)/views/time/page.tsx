import { Play } from "lucide-react";
import { Columns, Rail } from "@/components/layout";
import { Page, PageBody, PageHeader } from "@/components/page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Num } from "@/components/ui/num";
import { SectionLabel } from "@/components/ui/section";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { timeEntries, timesheet } from "@/lib/sample/views";

// Time view — a weekly timesheet (tasks × weekdays + totals) beside a track-time
// panel. Hours render through Num; the timer is a big mono figure. Server Component.
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"];

export default function TimeView() {
  const dayTotals = DAYS.map((_, di) =>
    timesheet.reduce((sum, r) => sum + (r.hours[di] ?? 0), 0),
  );
  const grand = dayTotals.reduce((s, h) => s + h, 0);
  const rowTotal = (hours: (number | null)[]) => hours.reduce<number>((s, h) => s + (h ?? 0), 0);

  return (
    <Page>
      <PageHeader
        eyebrow="Views · Time"
        title="Timesheet"
        description="Hours logged this week, by task — plus a quick track-time panel."
      />
      <PageBody>
        <Columns preset="main-rail" className="[--rail-w:18rem]">
          {/* timesheet grid */}
          <div className="overflow-hidden rounded-xl ring-1 ring-foreground/10">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="px-4">Task</TableHead>
                  {DAYS.map((d) => (
                    <TableHead key={d} className="text-right">{d}</TableHead>
                  ))}
                  <TableHead className="px-4 text-right">Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {timesheet.map((r) => (
                  <TableRow key={r.task}>
                    <TableCell className="px-4">
                      <span className="font-medium text-foreground">{r.task}</span>
                      <span className="ml-2 text-label text-muted-foreground">{r.project}</span>
                    </TableCell>
                    {r.hours.map((h, i) => (
                      <TableCell key={i} className="text-right">
                        {h != null ? <Num variant="meta" className="text-foreground">{h.toFixed(1)}</Num> : <span className="text-muted-foreground">·</span>}
                      </TableCell>
                    ))}
                    <TableCell className="px-4 text-right">
                      <Num variant="meta" className="font-medium text-foreground">{rowTotal(r.hours).toFixed(1)}</Num>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
              <TableFooter>
                <TableRow>
                  <TableCell className="px-4 text-label text-muted-foreground">Daily total</TableCell>
                  {dayTotals.map((t, i) => (
                    <TableCell key={i} className="text-right">
                      <Num variant="meta">{t.toFixed(1)}</Num>
                    </TableCell>
                  ))}
                  <TableCell className="px-4 text-right">
                    <Num variant="meta" className="font-semibold text-foreground">{grand.toFixed(1)}</Num>
                  </TableCell>
                </TableRow>
              </TableFooter>
            </Table>
          </div>

          {/* track-time panel */}
          <Rail>
            <Card>
              <CardHeader>
                <CardTitle>Track time</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between gap-3 rounded-lg bg-surface-sunk px-3 py-2">
                  <Num variant="stat">0:00:00</Num>
                  <Button size="sm">
                    <Play /> Start
                  </Button>
                </div>
                <p className="text-label text-muted-foreground">No timer running. Pick a task and start the clock.</p>
              </CardContent>
            </Card>

            <section className="mt-4">
              <SectionLabel className="mb-2">Logged today</SectionLabel>
              <div className="overflow-hidden rounded-xl ring-1 ring-foreground/10">
                {timeEntries.map((e) => (
                  <div key={e.id} className="flex items-center gap-3 border-b border-border px-4 py-3 last:border-b-0">
                    <div className="min-w-0 flex-1">
                      <span className="block truncate text-body text-foreground">{e.task}</span>
                      <span className="text-label text-muted-foreground">{e.when}</span>
                    </div>
                    <Num variant="meta" className="text-foreground">{e.dur}</Num>
                    <Badge variant="outline" tone={e.billable ? "ok" : "neutral"}>
                      {e.billable ? "Billable" : "Internal"}
                    </Badge>
                  </div>
                ))}
              </div>
            </section>
          </Rail>
        </Columns>
      </PageBody>
    </Page>
  );
}
