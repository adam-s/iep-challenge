"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Check, Pencil, X, AlertTriangle, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export type SupportDeliveryState =
  | "delivered"
  | "modified"
  | "not_applicable"
  | "blocked"
  | "not_yet";

const STATES: Array<{
  state: SupportDeliveryState;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
  tone: string;
}> = [
  {
    state: "delivered",
    label: "Delivered",
    Icon: Check,
    tone: "border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100",
  },
  {
    state: "modified",
    label: "Modified",
    Icon: Pencil,
    tone: "border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100",
  },
  {
    state: "not_applicable",
    label: "N/A",
    Icon: X,
    tone: "border-zinc-300 bg-zinc-50 text-zinc-700 hover:bg-zinc-100",
  },
  {
    state: "blocked",
    label: "Blocked",
    Icon: AlertTriangle,
    tone: "border-rose-300 bg-rose-50 text-rose-900 hover:bg-rose-100",
  },
];

export function SupportStateChip({
  supportId,
  studentId,
  lessonId,
  currentState,
}: {
  supportId: string;
  studentId: string;
  lessonId: string;
  currentState?: string;
}) {
  const qc = useQueryClient();
  const [optimisticState, setOptimisticState] = useState<SupportDeliveryState | undefined>(
    currentState as SupportDeliveryState | undefined,
  );

  const mutation = useMutation({
    mutationFn: async (state: SupportDeliveryState) => {
      const res = await fetch("/api/support-deliveries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ supportId, studentId, lessonId, deliveredState: state }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.reason ?? `HTTP ${res.status}`);
      }
      return res.json();
    },
    onMutate: (state) => {
      setOptimisticState(state);
    },
    onError: () => {
      setOptimisticState(currentState as SupportDeliveryState | undefined);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["today"] });
    },
  });

  return (
    <div className="flex flex-wrap gap-1" role="group" aria-label="Support delivery state">
      {STATES.map((s) => {
        const active = optimisticState === s.state;
        return (
          <button
            key={s.state}
            type="button"
            disabled={mutation.isPending}
            onClick={() => mutation.mutate(s.state)}
            aria-pressed={active}
            aria-label={`Mark as ${s.label}`}
            className={cn(
              "inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors disabled:opacity-50",
              active ? s.tone : "border-border bg-background text-muted-foreground hover:bg-accent",
            )}
          >
            {mutation.isPending && active ? (
              <Loader2 className="size-3 animate-spin" aria-hidden />
            ) : (
              <s.Icon className="size-3" aria-hidden />
            )}
            <span>{s.label}</span>
          </button>
        );
      })}
      {mutation.isError && (
        <span
          role="alert"
          className="text-[10px] text-rose-700"
        >
          {(mutation.error as Error).message}
        </span>
      )}
    </div>
  );
}
