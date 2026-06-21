import { AlertTriangleIcon, CircleDotIcon } from "lucide-react";
import * as React from "react";
import { cn } from "../lib/cn";

// CountdownChip — small "N school days" indicator. Used on UpcomingStrip
// rows + the ARD-prep messaging row.
//
// Lifted from prototypes/iep-messaging/src/components/feed/CountdownChip.tsx.
// The prototype emitted unicode glyphs (⚠ / ◐); we render Lucide icons
// to match the rest of the @iep/ui surface and the design-system
// "no decorative unicode" posture.

export interface CountdownChipProps {
  schoolDaysOut: number;
  className?: string;
}

export function CountdownChip({ schoolDaysOut, className }: CountdownChipProps) {
  const escalating = schoolDaysOut <= 1;
  const close = schoolDaysOut <= 4 && !escalating;
  return (
    <span
      data-countdown-chip=""
      className={cn(
        "inline-flex items-center gap-1 font-mono text-label",
        "[font-variant-numeric:tabular-nums]",
        escalating && "font-semibold text-status-overdue-fg",
        close && "text-fg-default",
        !escalating && !close && "text-fg-muted",
        className,
      )}
    >
      {escalating ? (
        <AlertTriangleIcon className="size-3.5" aria-hidden />
      ) : (
        <CircleDotIcon className="size-3.5" aria-hidden />
      )}
      {schoolDaysOut} school {schoolDaysOut === 1 ? "day" : "days"}
    </span>
  );
}
