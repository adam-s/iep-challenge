/**
 * StatCard — a DOMAIN atom (ours), composed from the shadcn Card surface + our
 * typography tokens. Neither shadcn nor Kibo ships a stat tile, so we author it —
 * FROM the Card primitive, never re-rolling a bordered box (that's the ad-hoc
 * surface the no-adhoc-surface rule forbids). Replaces the hand-rolled `Tile`.
 *
 * A labelled value: a small uppercase label naming the metric + the value beneath.
 * `tone` tints the VALUE for emphasis (e.g. an overdue count in alarm) — but the
 * label always names the metric, so tone is supplementary, never the sole carrier
 * of meaning (stays legible under any color-vision deficiency / in grayscale).
 * Card's radius/border/shadow are adopted as-is for family consistency; positioning
 * (width, flex) is the call site's job via `className`.
 */
import { type ReactNode } from "react";
import { Card } from "../components/ui/card.js";
import { SectionLabel } from "./section.js";
import { cn } from "../lib/cn.js";
import { type Tone } from "../lib/tone.js";

// A stat value tints for emphasis — no "accent"/"info" tone.
export type StatTone = Exclude<Tone, "accent" | "info">;

const VALUE_TONE: Record<StatTone, string> = {
  neutral: "text-foreground",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
};

export function StatCard(props: {
  readonly label: string;
  readonly value: ReactNode;
  /** Optional muted sub-line beneath the value (e.g. "of 8 required"). */
  readonly hint?: ReactNode;
  readonly tone?: StatTone;
  /** Positioning/sizing only (width, flex) — never restyles the surface. */
  readonly className?: string;
}) {
  const tone = props.tone ?? "neutral";
  return (
    <Card data-component="stat-card" className={cn("grid gap-0.5 px-3 py-2", props.className)}>
      <SectionLabel>{props.label}</SectionLabel>
      <span className={cn("text-sm font-medium", VALUE_TONE[tone])}>{props.value}</span>
      {props.hint ? <span className="text-xs text-muted-foreground">{props.hint}</span> : null}
    </Card>
  );
}
