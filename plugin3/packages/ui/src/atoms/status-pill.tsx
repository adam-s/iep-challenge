/**
 * StatusPill — a DOMAIN atom (ours), composed FROM the vendored Kibo Pill so it
 * inherits the canonical pill chassis (rounded-full · px-3 · text-xs · secondary)
 * — we add ONLY the semantic tone + icon. Status is NEVER color alone: every tone
 * carries a distinct icon AND a label, so it stays legible under any color-vision
 * deficiency (and in grayscale). Soft tint + AA-contrast ink.
 */
import { type ReactNode } from "react";
import { Check, Minus, X, Circle, Clock } from "lucide-react";
import { cn } from "../lib/cn.js";
import { Pill } from "../components/kibo/pill.js";
import { type Tone } from "../lib/tone.js";
import { type IconComponent } from "../lib/icon.js";

// Status carries no "accent" tone — it's a state, not a highlight.
export type StatusTone = Exclude<Tone, "accent">;

const TONE: Record<StatusTone, { readonly cls: string; readonly Icon: IconComponent }> = {
  success: { cls: "bg-success-bg text-success", Icon: Check },
  warning: { cls: "bg-warning-bg text-warning", Icon: Minus },
  danger: { cls: "bg-danger-bg text-danger", Icon: X },
  info: { cls: "bg-info-bg text-info", Icon: Clock },
  neutral: { cls: "bg-muted text-foreground", Icon: Circle },
};

export function StatusPill(props: {
  readonly tone: StatusTone;
  readonly children: ReactNode;
  readonly icon?: IconComponent;
}) {
  const { cls, Icon } = TONE[props.tone];
  const Glyph = props.icon ?? Icon;
  return (
    <Pill data-component="status-pill" className={cn("gap-1 px-2.5 py-1 font-semibold", cls)}>
      <Glyph className="size-3.5 shrink-0" aria-hidden />
      {props.children}
    </Pill>
  );
}
