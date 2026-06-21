import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Num } from "@/components/ui/num";
import { Sparkline } from "@/components/ui/sparkline";
import { SectionLabel } from "@/components/ui/section";

// StatTone — tones the headline VALUE (the strongest signal on the tile). The
// closed status set + a `muted` de-emphasis for a value that is present but not
// the point. The dashboards each invented their own value-coloring; this is the
// one set.
export type StatTone = "default" | "muted" | "ok" | "warning" | "overdue" | "info";

const VALUE_TONE: Record<StatTone, string> = {
  default: "text-foreground",
  muted: "text-muted-foreground",
  ok: "text-status-ok-fg",
  warning: "text-status-warning-fg",
  overdue: "text-status-overdue-fg",
  info: "text-status-info-fg",
};

// StatCard — the ONE KPI tile: an eyebrow label (optional trailing icon), a large
// mono value (toned by status), an optional unit, an optional muted sub-line, and
// an optional inline sparkline. `accent` is the single highlighted variant. Every
// dashboard had re-rolled this shape — satellite tiles, queue columns, monitoring
// strips, due-process dl/dd; this is the atomic unit they all collapse to.
export function StatCard({
  label,
  value,
  unit,
  sub,
  tone = "default",
  icon: Icon,
  accent,
  spark,
  className,
}: {
  label: string;
  value: string | number;
  unit?: string;
  sub?: React.ReactNode;
  tone?: StatTone;
  icon?: LucideIcon;
  accent?: boolean;
  spark?: number[];
  className?: string;
}) {
  return (
    <Card size="sm" tone={accent ? "accent" : "default"} className={cn("gap-0 p-4", className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center justify-between gap-2">
            <SectionLabel tone={accent ? "accent" : undefined}>{label}</SectionLabel>
            {Icon ? <Icon className="size-3.5 shrink-0 text-muted-foreground" strokeWidth={1.75} /> : null}
          </div>
          <div className="mt-2 flex items-baseline gap-1">
            <Num variant="stat" className={cn("tracking-tight", VALUE_TONE[tone])}>{value}</Num>
            {unit ? <span className="text-label text-muted-foreground">{unit}</span> : null}
          </div>
          {sub ? <div className="mt-1 text-label leading-relaxed text-muted-foreground">{sub}</div> : null}
        </div>
        {spark ? (
          <Sparkline data={spark} width={72} height={28} className={cn(VALUE_TONE[tone])} />
        ) : null}
      </div>
    </Card>
  );
}
