"use client";

import { Network } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useOpenViz, useVizSubjects } from "./VizProvider";

/**
 * Global header trigger. Hidden when no subjects are registered on the
 * current page — the button is only useful when there's something to show.
 */
export function VizTrigger() {
  const subjects = useVizSubjects();
  const { openViz } = useOpenViz();
  if (subjects.length === 0) return null;

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={() => openViz({})}
      aria-label={`Visualize this page (${subjects.length} subject${subjects.length === 1 ? "" : "s"})`}
      className="gap-1.5"
    >
      <Network className="size-4" aria-hidden />
      <span className="text-label">Visualize</span>
      <span className="inline-flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-status-info-surface px-1 text-microtext text-status-info-fg">
        {subjects.length}
      </span>
    </Button>
  );
}
