import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

// Timestamp — the one way to render a date/time value as text. Pairs with the
// formatters in `lib/datetime.ts` (which decide the wording); this decides the
// type treatment, and there are exactly two — distinguished by purpose:
//
//   • meta (default) — standalone metadata: the time at the right of a feed row,
//     a list, a table cell. Quiet mono micro that recedes, never shrinks, and
//     keeps digits column-aligned (monospace IS tabular — so NO `tabular-nums`;
//     that would be duplicate meaning).
//   • inline — a time embedded in a sentence ("Aisha · Case manager · 9:14 am").
//     Inherits the surrounding line's font/size/colour; mono mid-prose looks wrong.
//
// Always renders a semantic <time> element. Pass `dateTime` (machine ISO) when
// the call site has it; `children` is the human-formatted string.
const VARIANT: Record<"meta" | "inline" | "lead", string> = {
  // receding metadata: the time at the right of a feed row, a list, a cell.
  meta: "shrink-0 font-mono text-micro text-muted-foreground",
  // a time embedded in prose, or a date used as a content value — inherits the
  // surrounding line's font/size/colour (mono mid-prose looks wrong).
  inline: "",
  // a leading date/time COLUMN that organises a schedule or log (the row's key):
  // mono, one size up from meta, full ink — it leads rather than recedes.
  lead: "shrink-0 font-mono text-label text-foreground",
};

export function Timestamp({
  children,
  variant = "meta",
  dateTime,
  className,
}: {
  children: ReactNode;
  variant?: "meta" | "inline" | "lead";
  // Machine-readable ISO for the <time dateTime> attribute, when available.
  dateTime?: string;
  // Positioning only (e.g. `ml-auto`, `w-14`) — never for restyling the type.
  className?: string;
}) {
  return (
    <time
      data-slot="timestamp"
      data-variant={variant}
      dateTime={dateTime}
      className={cn(VARIANT[variant], className)}
    >
      {children}
    </time>
  );
}
