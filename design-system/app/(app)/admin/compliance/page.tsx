// District compliance heatmap — buildings down the left, regulatory
// obligations across the top. Each cell is a 0–100 compliance score rendered
// as a tokened swatch: the eye scans columns for program-wide weak spots and
// rows for the building whose principal needs a call. A district summary card
// carries the headline; a legend keys the color bands.

import {
  ArrowRight,
  Building2,
  Download,
  Filter,
  GraduationCap,
  Search,
  TrendingUp,
} from "lucide-react";
import { Page, PageBody, PageHeader } from "@/components/page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Num } from "@/components/ui/num";
import { Card } from "@/components/ui/card";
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
  buildings,
  districtSummary,
  obligations,
  type Building,
} from "@/lib/sample/compliance";
import { SectionLabel } from "@/components/ui/section";

// Tokened compliance bands — the one place the score→color mapping lives.
// >=95 steady (ok) · 85–94 watching (warning) · <85 call today (overdue).
function bandFor(value: number) {
  if (value >= 95) {
    return {
      surface: "bg-status-ok-surface",
      fg: "text-status-ok-fg",
      border: "border-status-ok-border",
    };
  }
  if (value >= 85) {
    return {
      surface: "bg-status-warning-surface",
      fg: "text-status-warning-fg",
      border: "border-status-warning-border",
    };
  }
  return {
    surface: "bg-status-overdue-surface",
    fg: "text-status-overdue-fg",
    border: "border-status-overdue-border",
  };
}

export default function ComplianceHeatmapPage() {
  return (
    <Page>
      <PageHeader
        eyebrow="District · Compliance"
        title="The thirty-thousand-foot view."
        description="Every building, every regulatory obligation, on one screen. Columns tell you where the district is weakest; rows tell you which principal to call."
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm">
              <Download strokeWidth={1.75} />
              Export
            </Button>
            <Button size="sm">
              Schedule board update
              <ArrowRight strokeWidth={2} />
            </Button>
          </div>
        }
      />
      <PageBody className="space-y-4">
        <DistrictSummaryCard />
        <FilterBar />
        <Heatmap />
        <Legend />
      </PageBody>
    </Page>
  );
}

function DistrictSummaryCard() {
  const cells: Array<{
    label: string;
    value: string;
    mono?: boolean;
    tone?: "ok";
    icon?: React.ReactNode;
  }> = [
    { label: "District", value: districtSummary.district },
    { label: "Open cases", value: String(districtSummary.totalCases), mono: true },
    {
      label: "Overall compliance",
      value: `${districtSummary.overallCompliance}%`,
      mono: true,
      tone: "ok",
    },
    {
      label: "Quarter trend",
      value: districtSummary.trend,
      icon: <TrendingUp className="size-3" strokeWidth={1.75} />,
    },
  ];
  return (
    <Card className="gap-0 p-0">
      <div className="grid grid-cols-2 divide-border md:grid-cols-4 md:divide-x">
        {cells.map((c) => (
          <div key={c.label} className="px-4 py-4">
            <SectionLabel>
              {c.label}
            </SectionLabel>
            <div
              className={cn(
                "mt-1 flex items-baseline gap-2 text-title font-semibold",
                c.tone === "ok" ? "text-status-ok-fg" : "text-foreground",
              )}
            >
              {c.icon ? (
                <span className="text-status-ok-fg">{c.icon}</span>
              ) : null}
              {c.mono ? (
                <Num variant="stat" className={c.tone ==="ok" ?"text-status-ok-fg" :"text-foreground"}>
                  {c.value}
                </Num>
              ) : (
                c.value
              )}
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

function FilterBar() {
  return (
    <Card className="flex flex-row flex-wrap items-center gap-3 rounded-lg p-3">
      <FilterPill icon={<Building2 className="size-3.5" strokeWidth={1.75} />} label="Scope" value="All buildings" />
      <FilterPill icon={<GraduationCap className="size-3.5" strokeWidth={1.75} />} label="Level" value="All" />
      <FilterPill label="Trimester" value="Trimester 3" />
      <FilterPill label="Threshold" value="Flag < 85%" />
      <div className="ml-auto flex items-center gap-2">
        <div className="flex min-w-56 items-center gap-2 rounded-md border border-input bg-card px-3 py-1.5 text-body text-muted-foreground">
          <Search className="size-3.5" strokeWidth={1.75} />
          <span>Search building, obligation…</span>
        </div>
        <Button variant="outline" size="sm">
          <Filter className="text-muted-foreground" strokeWidth={1.75} />
          View
        </Button>
      </div>
    </Card>
  );
}

function FilterPill({
  icon,
  label,
  value,
}: {
  icon?: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <Button variant="outline" size="sm" className="font-normal">
      {icon ? <span className="text-muted-foreground">{icon}</span> : null}
      <span className="text-muted-foreground">{label}</span>
      <span className="text-foreground">{value}</span>
    </Button>
  );
}

function Heatmap() {
  return (
    <Card className="gap-0 p-0">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="sticky left-0 z-10 min-w-56 bg-card">
              Building
            </TableHead>
            {obligations.map((o) => (
              <TableHead
                key={o.key}
                title={`${o.label} · ${o.citation.title}`}
                className="min-w-20 text-center"
              >
                {o.shortLabel}
              </TableHead>
            ))}
            <TableHead className="text-right">
              Bldg avg
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {buildings.map((b) => (
            <BuildingRow key={b.id} building={b} />
          ))}
          <DistrictAvgRow />
        </TableBody>
      </Table>
    </Card>
  );
}

function BuildingRow({ building }: { building: Building }) {
  const scores = obligations.map((o) => building.scores[o.key]);
  const avg = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
  return (
    <TableRow className="hover:bg-transparent">
      <TableCell className="sticky left-0 z-10 bg-card">
        <div className="text-body font-medium text-foreground">
          {building.name}
        </div>
        <div className="text-micro text-muted-foreground">
          {building.level} · {building.activeCases} active
        </div>
      </TableCell>
      {obligations.map((o) => (
        <TableCell key={o.key} className="px-1.5">
          <HeatCell value={building.scores[o.key]} />
        </TableCell>
      ))}
      <TableCell className="text-right">
        <Num className={cn("text-body", bandFor(avg).fg)}>
          {avg}
        </Num>
      </TableCell>
    </TableRow>
  );
}

function DistrictAvgRow() {
  const avgByObligation = obligations.map((o) => {
    const vals = buildings.map((b) => b.scores[o.key]);
    return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
  });
  const grandAvg = Math.round(
    avgByObligation.reduce((a, b) => a + b, 0) / avgByObligation.length,
  );
  return (
    <TableRow className="bg-muted hover:bg-muted">
      <TableCell className="sticky left-0 z-10 bg-muted">
        <SectionLabel>
          District average
        </SectionLabel>
      </TableCell>
      {avgByObligation.map((v, i) => (
        <TableCell key={obligations[i]!.key} className="px-1.5">
          <HeatCell value={v} small />
        </TableCell>
      ))}
      <TableCell className="text-right">
        <Num className={cn("text-body", bandFor(grandAvg).fg)}>
          {grandAvg}
        </Num>
      </TableCell>
    </TableRow>
  );
}

function HeatCell({ value, small }: { value: number; small?: boolean }) {
  const band = bandFor(value);
  return (
    <div
      title={`${value}%`}
      className={cn(
        "flex items-center justify-center rounded-md border",
        small ? "h-9" : "h-12",
        band.surface,
        band.border,
      )}
    >
      <Num className={cn("text-label font-medium", band.fg)}>
        {value}
      </Num>
    </div>
  );
}

function Legend() {
  const bands: Array<{ sample: number; label: string }> = [
    { sample: 97, label: "≥ 95% · steady" },
    { sample: 88, label: "85–94% · watching" },
    { sample: 70, label: "< 85% · call today" },
  ];
  return (
    <Card className="flex flex-row flex-wrap items-center gap-4 rounded-lg p-3 text-label text-muted-foreground">
      <span>Legend</span>
      {bands.map((b) => {
        const band = bandFor(b.sample);
        return (
          <span key={b.label} className="inline-flex items-center gap-2">
            <span
              className={cn("inline-block h-3 w-5 rounded-sm border", band.surface, band.border)}
            />
            {b.label}
          </span>
        );
      })}
      <Badge
        variant="outline"
        className="ml-auto gap-1 border-status-info-border bg-status-info-surface font-normal text-status-info-fg"
      >
        Open an obligation
        <ArrowRight className="size-3" strokeWidth={2} />
      </Badge>
    </Card>
  );
}
