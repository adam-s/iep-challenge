/**
 * SummaryStat — the "show, don't list" primitive.
 *
 * Iter 59. Replaces echo-lists with a single sentence-shaped fact:
 *   "Attended" + "4 of 4"
 *   "Decisions" + "3 by Casey Liu"
 *   "Notice acknowledged" + "May 19"
 *
 * Used wherever a surface would otherwise re-render a list that
 * another section already shows. The editorial rule (each fact
 * appears once) leans on this primitive — one section gets the
 * full list; the others summarize via SummaryStat.
 *
 * Slots:
 *   label  — what's being measured ("Attended", "Decisions")
 *   value  — the metric (ReactNode so it can include accent text
 *            or interleaved structure: "4 of 4", "3 by Casey Liu")
 *   hint   — optional small line beneath the value
 *   action — optional drill-in link rendered after the value
 *
 * Tones:
 *   neutral (default)  — muted label, ink value
 *   accent             — accent value (signals "next step")
 *   warn / danger      — for "X overdue" / "X at risk" callouts
 *
 * Two layouts:
 *   inline (default)  — single horizontal line: label · value
 *   stacked           — vertical: label above, value below in larger
 *                       type. Use when this is a KPI on a dashboard.
 */
import type { CSSProperties, ReactNode } from "react";

export type SummaryStatTone = "neutral" | "accent" | "warn" | "danger";
export type SummaryStatLayout = "inline" | "stacked";

export interface SummaryStatProps {
  readonly label: string;
  readonly value: ReactNode;
  readonly hint?: string;
  readonly action?: ReactNode;
  readonly tone?: SummaryStatTone;
  readonly layout?: SummaryStatLayout;
}

const TONE_VALUE_COLOR: Record<SummaryStatTone, string> = {
  neutral: "var(--ui-ink)",
  accent: "var(--ui-accent)",
  warn: "var(--ui-warn)",
  danger: "var(--ui-danger)",
};

export function SummaryStat(props: SummaryStatProps): ReactNode {
  const tone = props.tone ?? "neutral";
  const layout = props.layout ?? "inline";
  const labelStyle: CSSProperties = {
    color: "var(--ui-muted)",
    fontSize: "var(--ui-text-label)",
    lineHeight: "var(--ui-text-label-leading)",
    letterSpacing: "var(--ui-tracking-eyebrow)",
  };
  const valueStyle: CSSProperties = {
    color: TONE_VALUE_COLOR[tone],
    fontSize:
      layout === "stacked" ? "var(--ui-text-hero)" : "var(--ui-text-body)",
    lineHeight:
      layout === "stacked"
        ? "var(--ui-text-hero-leading)"
        : "var(--ui-text-body-leading)",
    fontWeight: layout === "stacked" ? 600 : 500,
  };
  const hintStyle: CSSProperties = {
    color: "var(--ui-subtle)",
    fontSize: "var(--ui-text-meta)",
    lineHeight: "var(--ui-text-meta-leading)",
  };

  if (layout === "stacked") {
    return (
      <div data-summary-stat data-stat-tone={tone} className="flex flex-col">
        <div
          data-summary-stat-label
          className="font-semibold uppercase"
          style={labelStyle}
        >
          {props.label}
        </div>
        <div data-summary-stat-value className="mt-1" style={valueStyle}>
          {props.value}
        </div>
        {props.hint !== undefined && (
          <div data-summary-stat-hint className="mt-1" style={hintStyle}>
            {props.hint}
          </div>
        )}
        {props.action !== undefined && (
          <div data-summary-stat-action className="mt-2">
            {props.action}
          </div>
        )}
      </div>
    );
  }

  // inline
  return (
    <div
      data-summary-stat
      data-stat-tone={tone}
      className="flex items-baseline justify-between gap-3"
    >
      <span
        data-summary-stat-label
        className="font-semibold uppercase"
        style={labelStyle}
      >
        {props.label}
      </span>
      <span className="flex items-baseline gap-2">
        <span data-summary-stat-value style={valueStyle}>
          {props.value}
        </span>
        {props.hint !== undefined && (
          <span data-summary-stat-hint style={hintStyle}>
            {props.hint}
          </span>
        )}
        {props.action !== undefined && (
          <span data-summary-stat-action>{props.action}</span>
        )}
      </span>
    </div>
  );
}
