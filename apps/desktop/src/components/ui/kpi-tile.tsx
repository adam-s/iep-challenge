import type { ReactNode } from "react";
import { Sparkline } from "./sparkline";

/**
 * Hero KPI tile — big number in --color-data, small uppercase label
 * above. Pattern lifted from CR Insights screenshots (research §2.1).
 *
 * Value typography is length-aware: short numeric values use the full
 * `--text-hero` weight; long values ("At criterion", projected dates)
 * scale down so they don't wrap onto multiple lines inside the column.
 */
export function KpiTile({
  label,
  value,
  subtitle,
  sparkline,
  trend,
  emphasis = "data",
}: {
  label: string;
  value: ReactNode;
  subtitle?: ReactNode;
  sparkline?: number[];
  trend?: { direction: "up" | "down" | "flat"; label: string };
  emphasis?: "data" | "ok" | "warn" | "anchor" | "ink";
}) {
  const valueColor = {
    data: "var(--color-data)",
    ok: "var(--color-ok)",
    warn: "var(--color-warn)",
    anchor: "var(--color-anchor)",
    ink: "var(--color-ink)",
  }[emphasis];

  // Length-aware sizing: keep big-number tiles dramatic, drop long
  // string tiles to a tighter scale so they fit without wrapping.
  const valueStr = typeof value === "string" ? value : String(value ?? "");
  const len = valueStr.length;
  const fontSize =
    len <= 4 ? 36 : len <= 8 ? 26 : len <= 14 ? 19 : 15;
  const isNumeric = /^[0-9.,%\-\/\s]+$/.test(valueStr) || len <= 4;

  return (
    <div style={{ minWidth: 0, padding: "14px 16px" }}>
      <div className="label-eyebrow" style={{ paddingBottom: 6 }}>
        {label}
      </div>
      <div
        className={isNumeric ? "tabular-nums" : undefined}
        style={{
          fontSize,
          fontWeight: 600,
          lineHeight: 1.1,
          color: valueColor,
          letterSpacing: "-0.01em",
          whiteSpace: len > 14 ? "normal" : "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
        }}
        title={valueStr}
      >
        {value}
      </div>
      {subtitle ? (
        <div
          style={{
            marginTop: 4,
            fontSize: 12,
            color: "var(--color-muted)",
          }}
        >
          {subtitle}
        </div>
      ) : null}
      {sparkline && sparkline.length > 1 ? (
        <div style={{ marginTop: 8 }}>
          <Sparkline values={sparkline} width={112} height={26} />
        </div>
      ) : null}
      {trend ? (
        <div
          style={{
            marginTop: 6,
            fontSize: 12,
            color:
              trend.direction === "up"
                ? "var(--color-ok)"
                : trend.direction === "down"
                  ? "var(--color-warn)"
                  : "var(--color-muted)",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {trend.direction === "up"
            ? "▲ "
            : trend.direction === "down"
              ? "▼ "
              : "— "}
          {trend.label}
        </div>
      ) : null}
    </div>
  );
}
