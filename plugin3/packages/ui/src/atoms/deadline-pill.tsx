/**
 * DeadlinePill — a DOMAIN atom (ours). The ONE deadline render: one Clock + an
 * optional label + due text, toned by urgency (neutral · warning · danger).
 * Composed FROM the vendored Kibo Pill, so it IS the same chip as StatusPill
 * (rounded-full · px-2.5 · text-xs · font-semibold) — we add only the tone.
 * ONE render, no variants: a deadline always looks the same. Urgency is never color
 * alone — the Clock + text carry it too (CVD-safe).
 */
import { Clock } from "lucide-react";
import { cn } from "../lib/cn.js";
import { Pill } from "../components/kibo/pill.js";
import { type Tone } from "../lib/tone.js";

// A deadline's urgency is a 3-step subset of the shared Tone vocabulary.
export type DeadlineTone = Extract<Tone, "neutral" | "warning" | "danger">;

const TONE: Record<DeadlineTone, string> = {
  neutral: "bg-muted text-muted-foreground",
  warning: "bg-warning-bg text-warning",
  danger: "bg-danger-bg text-danger",
};

export function DeadlinePill(props: {
  readonly label?: string;
  readonly due?: string;
  readonly tone?: DeadlineTone;
}) {
  return (
    <Pill data-component="deadline-pill" className={cn("gap-1 px-2.5 py-1 font-semibold", TONE[props.tone ?? "neutral"])}>
      <Clock className="size-3.5 shrink-0" aria-hidden />
      {props.label ? <span>{props.label}</span> : null}
      {props.due ? <span>{props.label ? `· ${props.due}` : props.due}</span> : null}
    </Pill>
  );
}
