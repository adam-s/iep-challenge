import { Clock } from "lucide-react";
import { cn } from "@/lib/utils";

export type DeadlineTone = "neutral" | "warning" | "alarm";

// pill = bordered chip surface (bg + border + text triad); inline = borderless,
// urgency carried by ink only.
const TONE_PILL: Record<DeadlineTone, string> = {
  neutral: "bg-muted text-muted-foreground border-border",
  warning: "bg-status-warning-surface text-status-warning-fg border-status-warning-border",
  alarm: "bg-status-overdue-surface text-status-overdue-fg border-status-overdue-border",
};
const TONE_INLINE: Record<DeadlineTone, string> = {
  neutral: "text-muted-foreground",
  warning: "text-status-warning-fg",
  alarm: "text-status-overdue-fg",
};

// DeadlinePill — the ONE deadline render: a clock + optional label + due text,
// toned by urgency (neutral / warning / alarm; derived upstream, never invented
// here). One Clock icon for every deadline in the app — never AlarmClock on the
// queue and CalendarClock on the board. Two variants by context:
//   • pill (default) — a bordered status chip; a standalone deadline object on a
//     record header or card footer.
//   • inline — borderless, urgency in the ink only; a deadline indicator inside a
//     dense row (a queue item, a board card, a meta line).
export function DeadlinePill({
  label,
  due,
  tone = "neutral",
  variant = "pill",
  className,
}: {
  label?: string;
  due?: string;
  tone?: DeadlineTone;
  variant?: "pill" | "inline";
  className?: string;
}) {
  return (
    <span
      data-component="deadline-pill"
      data-variant={variant}
      className={cn(
        "inline-flex items-center gap-1 text-label",
        variant === "pill"
          ? cn("gap-1.5 rounded-md border px-2 py-0.5", TONE_PILL[tone])
          : TONE_INLINE[tone],
        className,
      )}
    >
      <Clock className="size-3" strokeWidth={2} />
      {label ? <span className="font-medium">{label}</span> : null}
      {due ? <span className={label ? "opacity-80" : undefined}>{label ? `· ${due}` : due}</span> : null}
    </span>
  );
}
