/**
 * KeyValueGrid — labeled-field display block.
 *
 * Iter 60. The read-mode counterpart to a form: a two-column grid
 * of label/value pairs for showing detail metadata
 * ("Student", "Grade 8" / "Home language", "Spanish" /
 *  "FIE completed", "Dec 28, 2024"). Used wherever a surface needs
 * a structured key/value block that's denser than prose but lighter
 * than a table.
 *
 * Slots:
 *   rows — array of { label, value }. Required.
 *
 * Density:
 *   compact (default) — gap-tight (8px) between rows
 *   comfortable      — gap-related (12px) between rows
 *
 * Columns:
 *   - 1 (default): single-column stack; labels above values. Use for
 *                  narrow contexts (drawer body).
 *   - 2: side-by-side, label left + value right. Use for wider
 *        contexts (page detail).
 */
import type { CSSProperties, ReactNode } from "react";

export type KeyValueGridDensity = "compact" | "comfortable";

export interface KeyValueGridRow {
  readonly label: string;
  readonly value: ReactNode;
}

export interface KeyValueGridProps {
  readonly rows: readonly KeyValueGridRow[];
  readonly density?: KeyValueGridDensity;
  readonly columns?: 1 | 2;
}

const GAP_TOKEN: Record<KeyValueGridDensity, string> = {
  compact: "var(--ui-gap-tight)",
  comfortable: "var(--ui-gap-related)",
};

export function KeyValueGrid(props: KeyValueGridProps): ReactNode {
  const density = props.density ?? "compact";
  const columns = props.columns ?? 1;
  const containerStyle: CSSProperties = {
    display: "flex",
    flexDirection: "column",
    gap: GAP_TOKEN[density],
  };
  const labelStyle: CSSProperties = {
    color: "var(--ui-muted)",
    fontSize: "var(--ui-text-micro)",
    lineHeight: "var(--ui-text-micro-leading)",
    fontWeight: 600,
    textTransform: "uppercase",
    letterSpacing: "var(--ui-tracking-eyebrow)",
  };
  const valueStyle: CSSProperties = {
    color: "var(--ui-ink)",
    fontSize: "var(--ui-text-body)",
    lineHeight: "var(--ui-text-body-leading)",
  };

  return (
    <dl data-key-value-grid data-columns={columns} style={containerStyle}>
      {props.rows.map((row, i) => (
        <div
          key={i}
          data-kv-row
          className={
            columns === 2
              ? "flex items-baseline justify-between gap-4"
              : "flex flex-col gap-0.5"
          }
        >
          <dt style={labelStyle}>{row.label}</dt>
          <dd className="m-0" style={valueStyle}>
            {row.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
