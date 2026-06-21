"use client";

import { Network } from "lucide-react";
import { cn } from "@/lib/utils";
import { useOpenViz, useVizSubjects } from "./VizProvider";

interface VizBadgeProps {
  /** Subject id registered by a parent component or page. */
  subjectId: string;
  /** Optional label override; defaults to "View state chart" / "View rights graph". */
  label?: string;
  className?: string;
}

/**
 * Inline component-level affordance. Drop next to a status badge, an
 * obligation row, or any other surface that's driven by a registered viz
 * subject. Hidden when the referenced subject isn't currently registered
 * (e.g. on routes that don't load it).
 */
export function VizBadge({ subjectId, label, className }: VizBadgeProps) {
  const subjects = useVizSubjects();
  const { openViz } = useOpenViz();
  const subject = subjects.find((s) => s.id === subjectId);
  if (!subject) return null;

  const text =
    label ?? (subject.kind === "state-chart" ? "View state chart" : "View rights graph");

  return (
    <button
      type="button"
      onClick={() => openViz({ subjectId })}
      className={cn(
        "inline-flex items-center gap-1 rounded-sm border border-border-hairline bg-bg-surface px-1.5 py-0.5 text-microtext text-fg-muted transition-colors hover:border-status-info-border hover:bg-status-info-surface hover:text-status-info-fg",
        className,
      )}
      aria-label={`${text}: ${subject.label}`}
    >
      <Network className="size-3" aria-hidden />
      {text}
    </button>
  );
}
