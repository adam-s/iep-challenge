"use client";

import { RightsGraphView } from "@/components/viz/RightsGraphView";
import type { RightsGraphSubject } from "@/components/viz/types";

export function AdminRightsPanel({ subject }: { subject: RightsGraphSubject }) {
  return (
    <div className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
      <RightsGraphView subject={subject} />
    </div>
  );
}
