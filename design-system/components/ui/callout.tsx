import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

// Callout — a tinted panel for a reminder / note / inline status message. The
// ONE implementation of the "highlighted box with an icon and a line of copy"
// that surfaces kept hand-rolling (bg-primary/[0.04] + border-primary/30 + ring,
// or a status-surface div). Tone maps to the canonical surfaces; "accent" is the
// single indigo highlight. Compose a title, body, and an optional action.
export type CalloutTone = "accent" | "ok" | "warning" | "overdue" | "info" | "neutral";

const TONE_MAP: Record<CalloutTone, { box: string; icon: string }> = {
  accent: { box: "bg-surface-accent border-surface-accent-border", icon: "text-primary" },
  ok: { box: "bg-status-ok-surface border-status-ok-border", icon: "text-status-ok-fg" },
  warning: { box: "bg-status-warning-surface border-status-warning-border", icon: "text-status-warning-fg" },
  overdue: { box: "bg-status-overdue-surface border-status-overdue-border", icon: "text-status-overdue-fg" },
  info: { box: "bg-status-info-surface border-status-info-border", icon: "text-status-info-fg" },
  neutral: { box: "bg-surface-sunk border-border", icon: "text-muted-foreground" },
};

export function Callout({
  tone = "accent",
  icon: Icon,
  title,
  children,
  action,
  className,
}: {
  tone?: CalloutTone;
  icon?: LucideIcon;
  title?: string;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  const t = TONE_MAP[tone];
  return (
    <div className={cn("rounded-lg border p-4", t.box, className)}>
      <div className="flex gap-3">
        {Icon ? <Icon className={cn("mt-0.5 size-4 shrink-0", t.icon)} strokeWidth={1.75} /> : null}
        <div className="min-w-0 flex-1">
          {title ? (
            <div className="text-label font-medium text-foreground">{title}</div>
          ) : null}
          {children ? (
            <div className={cn("text-label leading-relaxed text-muted-foreground", title && "mt-1")}>
              {children}
            </div>
          ) : null}
          {action ? <div className="mt-3">{action}</div> : null}
        </div>
      </div>
    </div>
  );
}
