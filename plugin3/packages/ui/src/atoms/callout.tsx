/**
 * Callout — a DOMAIN atom (ours), composed from a div + our semantic tokens +
 * an optional lucide icon + an action slot. The ONE "tinted box with an icon, a
 * line of copy, and maybe an action" that surfaces otherwise hand-roll. Neither
 * shadcn nor Kibo ships it (Kibo's Banner is a full-width strip; this is an inset
 * panel). Tone reuses our status vocabulary so it reads as one family with
 * StatusPill / StatCard; meaning is carried by title/body text, never color alone.
 *
 * Used for the IEP "your next action" block (accent when it's on you, neutral when
 * you're waiting), and for inline reminders/notes.
 */
import { type ReactNode } from "react";
import { cn } from "../lib/cn.js";
import { type Tone } from "../lib/tone.js";
import { type IconComponent } from "../lib/icon.js";

// A callout can carry the full tone vocabulary, including "accent".
export type CalloutTone = Tone;

const TONE: Record<CalloutTone, { readonly box: string; readonly icon: string }> = {
  accent: { box: "bg-accent border-primary/30", icon: "text-primary" },
  success: { box: "bg-success-bg border-success/40", icon: "text-success" },
  warning: { box: "bg-warning-bg border-warning/40", icon: "text-warning" },
  danger: { box: "bg-danger-bg border-danger/40", icon: "text-danger" },
  info: { box: "bg-info-bg border-info/40", icon: "text-info" },
  neutral: { box: "bg-muted border-border", icon: "text-muted-foreground" },
};

export function Callout(props: {
  readonly tone?: CalloutTone;
  readonly icon?: IconComponent;
  readonly title?: ReactNode;
  readonly children?: ReactNode;
  /** A trailing affordance (a Button/Link), shown beneath the copy. */
  readonly action?: ReactNode;
  readonly className?: string;
}) {
  const t = TONE[props.tone ?? "accent"];
  const Icon = props.icon;
  return (
    <div data-component="callout" className={cn("rounded-lg border p-4", t.box, props.className)}>
      <div className="flex gap-3">
        {Icon ? <Icon className={cn("mt-0.5 size-4 shrink-0", t.icon)} /> : null}
        <div className="min-w-0 flex-1">
          {props.title != null ? (
            <div className="text-sm font-medium text-foreground">{props.title}</div>
          ) : null}
          {props.children != null ? (
            <div className={cn("text-sm leading-relaxed text-muted-foreground", props.title != null && "mt-1")}>
              {props.children}
            </div>
          ) : null}
          {props.action != null ? <div className="mt-3">{props.action}</div> : null}
        </div>
      </div>
    </div>
  );
}
