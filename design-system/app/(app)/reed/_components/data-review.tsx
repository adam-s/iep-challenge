"use client";

import { useState } from "react";
import { CheckCircle2, Layers, RefreshCcw } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Timestamp } from "@/components/ui/timestamp";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { Heading } from "@/components/ui/heading";
import {
  reedExistingData,
  type DataJudgment,
  type ExistingDataItem,
} from "@/lib/sample/eval-workflow";

const JUDGMENT_META: Record<
  DataJudgment,
  { label: string; icon: typeof CheckCircle2; on: string; dot: string }
> = {
  "still-valid": {
    label: "Still valid",
    icon: CheckCircle2,
    on: "border-status-ok-border bg-status-ok-surface text-status-ok-fg",
    dot: "bg-status-ok",
  },
  supplement: {
    label: "Supplement",
    icon: Layers,
    on: "border-status-warning-border bg-status-warning-surface text-status-warning-fg",
    dot: "bg-status-warning",
  },
  replace: {
    label: "Replace",
    icon: RefreshCcw,
    on: "border-status-overdue-border bg-status-overdue-surface text-status-overdue-fg",
    dot: "bg-status-overdue",
  },
};

const ORDER: DataJudgment[] = ["still-valid", "supplement", "replace"];

export function DataReview() {
  const [judgments, setJudgments] = useState<Record<string, DataJudgment>>(() =>
    Object.fromEntries(reedExistingData.map((d) => [d.id, d.judgment])),
  );

  const tally = ORDER.map((key) => ({
    key,
    count: Object.values(judgments).filter((j) => j === key).length,
  }));

  return (
    <Card className="gap-0 p-0">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
        <Heading variant="card">
          {reedExistingData.length} sources on file
        </Heading>
        <div className="flex flex-wrap items-center gap-1.5">
          {tally.map((t) => {
            const meta = JUDGMENT_META[t.key];
            return (
              <Badge
                key={t.key}
                variant="outline"
                className={cn("gap-1.5 font-normal", meta.on)}
              >
                <span className={cn("size-1.5 rounded-full", meta.dot)} />
                {t.count} {meta.label.toLowerCase()}
              </Badge>
            );
          })}
        </div>
      </header>
      <ul className="divide-y divide-border">
        {reedExistingData.map((d) => (
          <li key={d.id}>
            <DataRow
              item={d}
              value={judgments[d.id]}
              onChange={(j) =>
                setJudgments((prev) => ({ ...prev, [d.id]: j }))
              }
            />
          </li>
        ))}
      </ul>
    </Card>
  );
}

function DataRow({
  item,
  value,
  onChange,
}: {
  item: ExistingDataItem;
  value: DataJudgment;
  onChange: (j: DataJudgment) => void;
}) {
  return (
    <div className="grid grid-cols-1 gap-3 px-4 py-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-start md:gap-6">
      <div className="min-w-0">
        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
          <span className="text-body font-medium text-foreground">
            {item.source}
          </span>
          <Badge variant="outline" className="font-normal text-muted-foreground">
            {item.area}
          </Badge>
          <span className="font-mono text-micro text-muted-foreground">
            <Timestamp variant="inline">{item.capturedOn}</Timestamp> · by {item.by}
          </span>
        </div>
        {item.note ? (
          <p className="mt-1 max-w-prose text-label leading-relaxed text-muted-foreground">
            {item.note}
          </p>
        ) : null}
      </div>
      <JudgmentPicker value={value} onChange={onChange} />
    </div>
  );
}

function JudgmentPicker({
  value,
  onChange,
}: {
  value: DataJudgment;
  onChange: (j: DataJudgment) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label="Data judgment"
      className="grid grid-cols-3 gap-1 md:w-72"
    >
      {ORDER.map((key) => {
        const meta = JUDGMENT_META[key];
        const on = key === value;
        const Icon = meta.icon;
        return (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(key)}
            className={cn(
              "inline-flex flex-col items-center justify-center gap-1 rounded-md border px-2 py-2 text-label transition-colors",
              on
                ? cn(meta.on, "font-medium")
                : "border-border bg-card text-muted-foreground hover:bg-muted",
            )}
          >
            <Icon className="size-3.5" strokeWidth={1.75} />
            {meta.label}
          </button>
        );
      })}
    </div>
  );
}
