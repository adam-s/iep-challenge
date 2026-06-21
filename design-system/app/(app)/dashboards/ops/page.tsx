import Link from "next/link";
import { AlertTriangle, Inbox } from "lucide-react";
import { Page, PageBody, PageHeader } from "@/components/page";
import { Columns, Rail } from "@/components/layout";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { DeadlinePill } from "@/components/ui/deadline-pill";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { needsAttention, overdueWork } from "@/lib/sample/analytics";
import { SectionLabel } from "@/components/ui/section";
import { Heading } from "@/components/ui/heading";

export default function OpsPage() {
  return (
    <Page>
      <PageHeader
        eyebrow="Dashboard · Operations"
        title="What needs to happen today."
        description="A dense table of past-due work on the left; the attention rail on the right. The rail is the corridor — what's coming — and the table is the room you act in."
      />
      <PageBody>
        <Columns preset="main-rail">
          <Card className="gap-0 overflow-hidden p-0">
            <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
              <div>
                <Heading variant="card" as="h2">Past due · open work</Heading>
                <p className="text-label text-muted-foreground">
                  Oldest first. Open the task to act on it.
                </p>
              </div>
              <span className="font-mono text-label text-muted-foreground">
                {overdueWork.length} items
              </span>
            </header>
            {overdueWork.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  icon={Inbox}
                  title="Clean slate."
                  description="Nothing's past due. Use the rail to plan ahead — we'll surface anything that drifts."
                />
              </div>
            ) : (
              <>
                {/* Compact (below lg): stacked rows — title on its own line,
                    stage + overdue badge on a second line — so titles never
                    crush into a too-narrow column. */}
                <ul className="divide-y divide-border lg:hidden">
                  {overdueWork.map((t) => (
                    <li key={t.id} className="px-4 py-3">
                      <div className="text-body font-medium text-foreground">{t.title}</div>
                      <div className="text-label text-muted-foreground">
                        {t.detail} · {t.studentRef}
                      </div>
                      <div className="mt-2 flex items-center justify-between gap-3">
                        <Badge variant="outline" className="font-normal text-muted-foreground">
                          {t.stage}
                        </Badge>
                        <span className="inline-flex items-center gap-1 font-mono text-label text-status-overdue-fg">
                          <AlertTriangle className="size-3" strokeWidth={2} />
                          {t.daysLate}d late
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>

                {/* Desktop (lg+): the dense table. */}
                <div className="hidden lg:block">
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="px-4">
                          Task
                        </TableHead>
                        <TableHead>
                          Stage
                        </TableHead>
                        <TableHead className="px-4 text-right">
                          Overdue
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {overdueWork.map((t) => (
                        <TableRow key={t.id}>
                          <TableCell className="px-4 py-3 whitespace-normal">
                            <div className="text-body font-medium text-foreground">{t.title}</div>
                            <div className="text-label text-muted-foreground">
                              {t.detail} · {t.studentRef}
                            </div>
                          </TableCell>
                          <TableCell className="py-3">
                            <Badge variant="outline" className="font-normal text-muted-foreground">
                              {t.stage}
                            </Badge>
                          </TableCell>
                          <TableCell className="px-4 py-3 text-right">
                            <span className="inline-flex items-center gap-1 font-mono text-label text-status-overdue-fg">
                              <AlertTriangle className="size-3" strokeWidth={2} />
                              {t.daysLate}d late
                            </span>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </>
            )}
          </Card>

          <Rail>
            <SectionLabel>
              Needs your eye
            </SectionLabel>
            <ul className="space-y-2">
              {needsAttention.map((s) => {
                const urgent = s.daysOut <= 5;
                return (
                  <li key={s.id}>
                    <Card
                      size="sm"
                      className={cn(
                        "gap-0 p-3",
                        urgent && "ring-status-overdue-border/60 bg-status-overdue-surface/40",
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Link
                          href={`/students/${s.id}`}
                          className="text-body font-medium text-foreground hover:underline"
                        >
                          {s.shortName}
                        </Link>
                        <DeadlinePill
                          variant="inline"
                          tone={urgent ? "alarm" : "neutral"}
                          due={s.daysOut < 0 ? `${-s.daysOut}d late` : `${s.daysOut}d`}
                        />
                      </div>
                      <p className="mt-1 text-label leading-relaxed text-muted-foreground">
                        {s.label} · due {s.due}
                      </p>
                    </Card>
                  </li>
                );
              })}
            </ul>
          </Rail>
        </Columns>
      </PageBody>
    </Page>
  );
}
