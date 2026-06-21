"use client";

import { StateChartView } from "@/components/viz/StateChartView";
import type { StateChartSubject } from "@/components/viz/types";

export function AdminStateChartPanel({ subject }: { subject: StateChartSubject }) {
  return (
    <div className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
      <StateChartView subject={subject} />
    </div>
  );
}
