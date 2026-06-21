"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

const RUBRICS = [
  { value: "independent", label: "Independent" },
  { value: "with_prompt", label: "With prompt" },
  { value: "with_support", label: "With support" },
  { value: "not_yet", label: "Not yet" },
] as const;

type Rubric = (typeof RUBRICS)[number]["value"];

export function MeasurementQuickCard({
  goalId,
  goalDomain,
  goalStatement,
}: {
  goalId: string;
  goalDomain: string;
  goalStatement: string;
}) {
  const qc = useQueryClient();
  const [submitted, setSubmitted] = useState<Rubric | null>(null);

  const mutation = useMutation({
    mutationFn: async (rubric: Rubric) => {
      const res = await fetch("/api/measurements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ goalId, rubric, capturedAt: new Date().toISOString() }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.reason ?? `HTTP ${res.status}`);
      }
      return res.json();
    },
    onSuccess: (_data, rubric) => {
      setSubmitted(rubric);
      qc.invalidateQueries({ queryKey: ["today"] });
    },
  });

  return (
    <div className="rounded-md border bg-background p-2 text-[11px]">
      <p className="font-mono uppercase tracking-wide text-muted-foreground">
        {goalDomain.replace(/_/g, " ")}
      </p>
      <p className="line-clamp-2 text-[12px] text-foreground">{goalStatement}</p>
      <div className="mt-1.5 flex flex-wrap gap-1" role="group" aria-label="Goal-progress rubric">
        {RUBRICS.map((r) => {
          const active = submitted === r.value;
          return (
            <button
              key={r.value}
              type="button"
              disabled={mutation.isPending}
              onClick={() => mutation.mutate(r.value)}
              aria-pressed={active}
              aria-label={`Capture ${r.label}`}
              className={cn(
                "inline-flex items-center gap-1 rounded-md border px-2 py-1 transition-colors disabled:opacity-50",
                active
                  ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                  : "border-border bg-background text-muted-foreground hover:bg-accent",
              )}
            >
              {mutation.isPending ? (
                <Loader2 className="size-3 animate-spin" aria-hidden />
              ) : active ? (
                <Check className="size-3" aria-hidden />
              ) : null}
              {r.label}
            </button>
          );
        })}
      </div>
      {mutation.isError && (
        <p role="alert" className="mt-1 text-[10px] text-rose-700">
          {(mutation.error as Error).message}
        </p>
      )}
    </div>
  );
}
