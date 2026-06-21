import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Timer } from "lucide-react";
import { Page, PageBody } from "@/components/page";
import { Heading } from "@/components/ui/heading";
import { RecordHeader } from "@/components/ui/record-header";
import { Badge } from "@/components/ui/badge";
import { Timestamp } from "@/components/ui/timestamp";
import { Num } from "@/components/ui/num";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { InitialsAvatar } from "@/components/ui/initials-avatar";
import { Sparkline } from "@/components/ui/sparkline";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import {
  aimProbeStudentId,
  getProgress,
  type Probe,
  type Tone,
} from "@/lib/sample/progress";

const PROBE_BADGE: Record<Tone, string> = {
  good: "border-status-ok-border bg-status-ok-surface text-status-ok-fg",
  warn: "border-status-warning-border bg-status-warning-surface text-status-warning-fg",
  abnormal: "border-status-overdue-border bg-status-overdue-surface text-status-overdue-fg",
  muted: "border-border bg-muted text-muted-foreground",
};

const PROBE_LABEL: Record<Tone, string> = {
  good: "On aim",
  warn: "Watch",
  abnormal: "Off aim",
  muted: "Paused",
};

const SPARK_TONE: Record<Tone, string> = {
  good: "text-status-ok",
  warn: "text-status-warning",
  abnormal: "text-status-overdue",
  muted: "text-muted-foreground",
};

export default async function StudentMonitorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  // Default to a known student so a bare /monitoring/<id> still resolves to a
  // populated surface during review.
  const record = getProgress(id) ?? getProgress(aimProbeStudentId);
  if (!record) notFound();

  const connected = record.probes.filter((p) => p.connected).length;

  return (
    <Page>
      <RecordHeader
        className="border-b border-border"
        avatar={<InitialsAvatar name={record.shortName} size="lg" />}
        backHref="/monitoring"
        backLabel="← Monitoring"
        title={record.shortName}
        status={
          <Badge variant="outline" tone="ok">
            {record.status}
          </Badge>
        }
        meta={
          <>
            <Badge variant="outline" className="font-mono font-normal text-muted-foreground">
              {record.caseNumber}
            </Badge>
            <Badge variant="outline" className="font-normal text-muted-foreground">
              {record.grade} · {record.planType}
            </Badge>
            <Badge variant="outline" className="font-normal text-muted-foreground">
              {record.setting}
            </Badge>
            <Badge variant="outline" className="font-normal text-muted-foreground">
              Tier {record.serviceTier}
            </Badge>
            <Badge variant="outline" className="font-normal text-muted-foreground">
              {record.fundingTag}
            </Badge>
          </>
        }
        actions={
          <Button asChild>
            <Link href="/monitoring/probe">
              <Timer className="size-3.5" strokeWidth={2} />
              Run a probe
            </Link>
          </Button>
        }
      />

      <PageBody>
        <section>
          <div className="flex items-end justify-between gap-3">
            <div>
              <Heading variant="section">
                Wired probes
              </Heading>
              <p className="mt-0.5 text-label text-muted-foreground">
                <span className="font-mono text-foreground">
                  {connected} / {record.probes.length}
                </span>{" "}
                streaming · each probe is bound to a goal.
              </p>
            </div>
            <Link
              href="/monitoring/aim-line"
              className="inline-flex items-center gap-1 text-label font-medium text-primary"
            >
              Open aim line <ArrowRight className="size-3" strokeWidth={2} />
            </Link>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {record.probes.map((p) => (
              <ProbeCard key={p.id} probe={p} />
            ))}
          </div>
        </section>

        <section>
          <Card className="gap-0 overflow-hidden p-0">
            <header className="border-b border-border px-4 py-3">
              <Heading variant="card">Probe history</Heading>
              <p className="text-label text-muted-foreground">
                Most recent readings across every wired probe.
              </p>
            </header>
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="px-4">
                    When
                  </TableHead>
                  <TableHead>
                    Probe
                  </TableHead>
                  <TableHead>
                    Value
                  </TableHead>
                  <TableHead className="px-4">
                    Context
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {record.readings.map((r) => {
                  const probe = record.probes.find((p) => p.id === r.probeId);
                  return (
                    <TableRow key={r.id}>
                      <TableCell className="px-4 py-2">
                        <Timestamp variant="lead">{r.when}</Timestamp>
                      </TableCell>
                      <TableCell className="py-2 text-body text-foreground">
                        {probe?.name ?? r.probeId}
                      </TableCell>
                      <TableCell className="py-2 text-body text-foreground">
                        <Num>{r.value}</Num>
                      </TableCell>
                      <TableCell className="px-4 py-2 whitespace-normal text-label text-muted-foreground">
                        {r.context ?? "—"}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Card>
        </section>
      </PageBody>
    </Page>
  );
}

function ProbeCard({ probe }: { probe: Probe }) {
  return (
    <Card size="sm" className="gap-0 p-0">
      <div className="flex items-start justify-between gap-3 border-b border-border px-4 py-3">
        <div className="min-w-0">
          <Heading variant="card" className="truncate">{probe.name}</Heading>
          <p className="mt-0.5 text-label text-muted-foreground">{probe.vendor}</p>
          <p className="font-mono text-micro text-muted-foreground">ID: {probe.probeId}</p>
        </div>
        <Badge variant="outline" className={cn("shrink-0 font-normal", PROBE_BADGE[probe.tone])}>
          {PROBE_LABEL[probe.tone]}
        </Badge>
      </div>
      <div className="flex items-end justify-between gap-3 px-4 py-3">
        <div className="min-w-0">
          <div className="flex items-baseline gap-1.5">
            <Num
              variant="stat"
              className={cn(probe.connected ?"text-foreground" :"text-muted-foreground")}
            >
              {probe.latestValue}
            </Num>
          </div>
          <div className="mt-0.5"><Timestamp>{probe.latestAt}</Timestamp></div>
        </div>
        {probe.trend.length > 1 ? (
          <Sparkline
            data={probe.trend}
            width={84}
            height={28}
            className={cn("shrink-0", probe.connected ? SPARK_TONE[probe.tone] :"text-muted-foreground")}
          />
        ) : null}
      </div>
      <div className="flex items-center gap-2 border-t border-border px-4 py-2">
        <Badge variant="outline" className="font-mono text-micro font-normal text-muted-foreground">
          {probe.cadence}
        </Badge>
        <span className="truncate text-micro text-muted-foreground">{probe.boundGoalLabel}</span>
      </div>
      {probe.note ? (
        <div
          className={cn(
            "border-t px-4 py-2 text-micro leading-relaxed",
            probe.tone === "warn"
              ? "border-status-warning-border bg-status-warning-surface text-status-warning-fg"
              : probe.tone === "abnormal"
                ? "border-status-overdue-border bg-status-overdue-surface text-status-overdue-fg"
                : "border-border text-muted-foreground",
          )}
        >
          {probe.note}
        </div>
      ) : null}
    </Card>
  );
}
