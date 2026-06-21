import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Page, PageBody, PageHeader } from "@/components/page";
import { Card } from "@/components/ui/card";
import { PersonName } from "@/components/ui/person-name";
import { Num } from "@/components/ui/num";
import { cn } from "@/lib/utils";
import { heatmapDomains, heatmapRows, type HeatCell, type Tone } from "@/lib/sample/progress";
import { SectionLabel } from "@/components/ui/section";

// tone → cell surface/fg/border triad. The same status token family the rest of
// the system uses; saturation reads as "how far from aim".
const CELL: Record<Tone, string> = {
  good: "border-status-ok-border bg-status-ok-surface text-status-ok-fg",
  warn: "border-status-warning-border bg-status-warning-surface text-status-warning-fg",
  abnormal: "border-status-overdue-border bg-status-overdue-surface text-status-overdue-fg",
  muted: "border-border bg-surface-sunk text-muted-foreground",
};

export default function HeatmapPage() {
  return (
    <Page>
      <PageHeader
        eyebrow="Caseload · Heatmap"
        title="Where the caseload sits, right now."
        description="Every student down the left, every goal domain across the top. Read the columns to find weak spots in the program; read the rows to find a student to call."
      />
      <PageBody>
        <nav className="flex items-center gap-1.5 text-label text-muted-foreground">
          <Link href="/monitoring" className="inline-flex items-center gap-1 hover:underline">
            <ArrowLeft className="size-3" strokeWidth={1.75} />
            Monitoring
          </Link>
          <span>·</span>
          <span className="text-foreground">Heatmap</span>
        </nav>

        <Card className="gap-0 overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full border-separate border-spacing-0">
              <thead>
                <tr>
                  <SectionLabel as="th" className="sticky left-0 z-10 border-b border-r border-border bg-card px-4 py-2 text-left">
                    Student
                  </SectionLabel>
                  {heatmapDomains.map((d) => (
                    <SectionLabel
                      as="th"
                      key={d}
                      className="min-w-[4.5rem] border-b border-border px-2 py-2 text-center"
                    >
                      {d}
                    </SectionLabel>
                  ))}
                  <SectionLabel as="th" className="border-b border-border px-3 py-2 text-right">
                    Off-aim
                  </SectionLabel>
                </tr>
              </thead>
              <tbody>
                {heatmapRows.map((row) => {
                  const offAim = row.cells.filter((c) => c && (c.tone === "warn" || c.tone === "abnormal")).length;
                  return (
                    <tr key={row.studentId}>
                      <td className="sticky left-0 z-10 border-b border-r border-border bg-card px-4 py-2">
                        <Link href={`/monitoring/${row.studentId}`} className="block hover:underline">
                          <div className="text-body"><PersonName>{row.shortName}</PersonName></div>
                          <div className="font-mono text-micro text-muted-foreground">
                            {row.caseNumber} · {row.grade}
                          </div>
                        </Link>
                      </td>
                      {row.cells.map((cell, i) => (
                        <td key={heatmapDomains[i]} className="border-b border-border px-1.5 py-1.5">
                          <Cell cell={cell} />
                        </td>
                      ))}
                      <td className="border-b border-border px-3 py-2 text-right">
                        <Num
                          className={cn(
                            "text-body",
                            offAim === 0
                              ? "text-muted-foreground"
                              : offAim === 1
                                ? "text-status-warning-fg"
                                : "text-status-overdue-fg",
                          )}
                        >
                          {offAim}
                        </Num>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>

        <Card size="sm" className="flex-row flex-wrap items-center gap-4 p-4 text-label text-muted-foreground">
          <span>Legend</span>
          <LegendSwatch tone="good" label="On or above aim" />
          <LegendSwatch tone="warn" label="Drifting" />
          <LegendSwatch tone="abnormal" label="Off-aim · review" />
          <LegendSwatch tone="muted" label="No data / not applicable" />
          <span className="ml-auto">Open a row to read the student’s wired probes.</span>
        </Card>
      </PageBody>
    </Page>
  );
}

function Cell({ cell }: { cell: HeatCell }) {
  if (!cell) {
    return (
      <div className="flex h-12 items-center justify-center rounded-md border border-border bg-surface-sunk text-label text-muted-foreground">
        —
      </div>
    );
  }
  return (
    <div className={cn("flex h-12 flex-col items-center justify-center rounded-md border", CELL[cell.tone])}>
      <Num className="text-label font-medium">{cell.value}</Num>
      {cell.unit ? <span className="text-micro">{cell.unit}</span> : null}
    </div>
  );
}

function LegendSwatch({ tone, label }: { tone: Tone; label: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className={cn("inline-block h-3 w-5 rounded-sm border", CELL[tone])} />
      {label}
    </span>
  );
}
