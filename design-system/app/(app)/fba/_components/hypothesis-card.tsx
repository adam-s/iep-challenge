"use client";

import { useState } from "react";
import { Brain, Sparkles } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Heading } from "@/components/ui/heading";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  fbaFunctionOptions,
  fbaHypothesis,
  type FbaFunction,
} from "@/lib/sample/eval-workflow";
import { SectionLabel } from "@/components/ui/section";

const CONFIDENCE_TONE: Record<FbaHypothesisConfidence, "ok" | "warning" | "none"> = {
  high: "ok",
  medium: "warning",
  low: "none",
};

type FbaHypothesisConfidence = "high" | "medium" | "low";

export function HypothesisCard() {
  const [fn, setFn] = useState<FbaFunction>(fbaHypothesis.function);
  const selected = fbaFunctionOptions.find((o) => o.value === fn)!;
  // The team's primary hypothesis keeps its rationale; alternate functions read
  // as "under consideration" so the user sees the toggle has consequences.
  const isPrimary = fn === fbaHypothesis.function;

  return (
    <Card tone="accent" className="gap-0 p-0">
      <div className="flex items-start gap-3 px-4 py-4">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-surface-accent text-primary">
          <Brain className="size-4" strokeWidth={1.75} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <SectionLabel tone="accent">
              Most likely function
            </SectionLabel>
            <Badge
              variant="outline"
              tone={isPrimary ? CONFIDENCE_TONE[fbaHypothesis.confidence] : "none"}
              className={cn(
                "font-normal",
                (!isPrimary || CONFIDENCE_TONE[fbaHypothesis.confidence] === "none") &&
                  "border-border text-muted-foreground",
              )}
            >
              {isPrimary
                ? `${fbaHypothesis.confidence} confidence`
                : "under consideration"}
            </Badge>
          </div>
          <Heading variant="section" as="h3" className="mt-1">
            {isPrimary ? fbaHypothesis.label : `${selected.label} — ${selected.hint.toLowerCase()}`}
          </Heading>
          <p className="mt-2 max-w-prose text-body leading-relaxed text-foreground">
            {isPrimary
              ? fbaHypothesis.rationale
              : `The team's primary hypothesis is "${fbaHypothesis.label}". Selecting ${selected.label.toLowerCase()} would re-frame the plan around ${selected.hint.toLowerCase()} — re-draft from the data before committing.`}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-border px-4 py-3">
        <SectionLabel>
          Function
        </SectionLabel>
        <div role="radiogroup" aria-label="Behavior function" className="flex flex-wrap gap-1.5">
          {fbaFunctionOptions.map((o) => {
            const on = o.value === fn;
            return (
              <button
                key={o.value}
                type="button"
                role="radio"
                aria-checked={on}
                title={o.hint}
                onClick={() => setFn(o.value)}
                className={cn(
                  "rounded-full border px-3 py-1 text-label transition-colors",
                  on
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-muted-foreground hover:bg-muted",
                )}
              >
                {o.label}
              </button>
            );
          })}
        </div>
        <Button variant="ghost" size="sm" className="ml-auto text-primary">
          <Sparkles strokeWidth={1.75} />
          Re-draft from the data
        </Button>
      </div>
    </Card>
  );
}
