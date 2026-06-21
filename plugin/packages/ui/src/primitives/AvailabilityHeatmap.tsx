/**
 * AvailabilityHeatmap — Motif #6 from `plugin/temp/visualization-strategy.md`.
 *
 * Tier 2 visualization (hand-authored inline SVG). The doc nominally
 * classifies this as Tier 3 (visx) but the cell count for an IEP
 * meeting (≤10 participants × ≤10 candidate slots = ≤100 cells)
 * is well inside hand-authored SVG territory; reaching for visx
 * would add a ~200KB dep for no scaling / axis / brushing benefit.
 *
 * Grid: rows = required participants, columns = candidate time
 * slots. Cell intensity = availability:
 *   - "available"     — fully free (filled accent-soft)
 *   - "soft_conflict" — has a tentative thing, can move (mid)
 *   - "hard_conflict" — has a hard block (light)
 *   - "unavailable"   — out (very light / x)
 *
 * Below the grid: a totals row showing the count of "available"
 * participants per slot. The slot with the highest total is
 * highlighted in accent — that's the recommended convene window.
 *
 * Accessibility: SVG role="img" + per-cell <title> for screen-
 * reader exploration ("Casey Liu, Mon 9am — available"). Headers
 * use Geist Sans; counts use Geist Mono. Status carried by SHAPE
 * (filled vs hollow vs ×) AND label AND color so the signal isn't
 * color-only.
 */
import type { ReactNode } from "react";

export type AvailabilityStatus =
  | "available"
  | "soft_conflict"
  | "hard_conflict"
  | "unavailable";

export interface AvailabilitySlot {
  /** Stable id used as React key + data attribute. */
  readonly id: string;
  /** Short label (e.g. "Mon 9am", "Tue 2pm"). */
  readonly label: string;
  /** Optional sub-label rendered smaller (e.g. "5/26"). */
  readonly sublabel?: string;
}

export interface AvailabilityRow {
  /** Stable id. */
  readonly personId: string;
  /** Display name shown in the row header ("Casey Liu"). */
  readonly displayName: string;
  /** Optional role chip text shown below the name ("case_manager"). */
  readonly roleLabel?: string;
  /** Availability per slot, indexed parallel to `slots`. */
  readonly availability: readonly AvailabilityStatus[];
}

export interface AvailabilityHeatmapProps {
  readonly slots: readonly AvailabilitySlot[];
  readonly rows: readonly AvailabilityRow[];
  /** Optional accessibility title. */
  readonly title?: string;
}

// Iter 79i: bumped from 36 → 64 so column headers like "Mon 9am"
// fit without horizontal overlap. The heatmap container still does
// overflow-x-auto, so very dense slot counts scroll horizontally
// rather than truncate.
const CELL_SIZE = 64;
const ROW_HEIGHT = 44;
const ROW_HEADER_WIDTH = 180;
const HEADER_HEIGHT = 56;
const TOTALS_HEIGHT = 36;

function cellStyle(status: AvailabilityStatus): {
  fill: string;
  stroke: string;
  symbol: string;
  textColor: string;
} {
  switch (status) {
    case "available":
      return {
        fill: "var(--ui-accent-soft)",
        stroke: "var(--ui-accent-soft-border)",
        symbol: "●",
        textColor: "var(--ui-accent)",
      };
    case "soft_conflict":
      return {
        fill: "var(--ui-warn-soft)",
        stroke: "var(--ui-warn-soft-border)",
        symbol: "◐",
        textColor: "var(--ui-warn)",
      };
    case "hard_conflict":
      return {
        fill: "var(--ui-danger-soft)",
        stroke: "var(--ui-hairline)",
        symbol: "○",
        textColor: "var(--ui-danger)",
      };
    case "unavailable":
      return {
        fill: "var(--ui-canvas-soft)",
        stroke: "var(--ui-hairline)",
        symbol: "×",
        textColor: "var(--ui-subtle)",
      };
  }
}

function statusLabel(s: AvailabilityStatus): string {
  switch (s) {
    case "available":
      return "available";
    case "soft_conflict":
      return "soft conflict";
    case "hard_conflict":
      return "hard conflict";
    case "unavailable":
      return "unavailable";
  }
}

function computeTotals(rows: readonly AvailabilityRow[]): readonly {
  available: number;
  total: number;
}[] {
  if (rows.length === 0) return [];
  const slotCount = rows[0]?.availability.length ?? 0;
  const totals: { available: number; total: number }[] = [];
  for (let s = 0; s < slotCount; s++) {
    let available = 0;
    for (const row of rows) {
      if (row.availability[s] === "available") available += 1;
    }
    totals.push({ available, total: rows.length });
  }
  return totals;
}

export function AvailabilityHeatmap(
  props: AvailabilityHeatmapProps,
): ReactNode {
  const { slots, rows, title } = props;
  if (slots.length === 0 || rows.length === 0) return null;

  const totals = computeTotals(rows);
  const maxAvailable = Math.max(...totals.map((t) => t.available));
  const recommendedSlotIdx = totals.findIndex((t) => t.available === maxAvailable);

  const width = ROW_HEADER_WIDTH + slots.length * CELL_SIZE;
  const height = HEADER_HEIGHT + rows.length * ROW_HEIGHT + TOTALS_HEIGHT;

  const altText =
    title ??
    `Availability heatmap: ${String(rows.length)} participant(s) across ${String(slots.length)} time slot(s). Recommended slot: ${slots[recommendedSlotIdx]?.label ?? "—"} (${String(maxAvailable)} of ${String(rows.length)} available).`;

  return (
    <div
      data-availability-heatmap
      className="w-full overflow-x-auto bg-surface"
      
    >
      <svg
        role="img"
        aria-label={altText}
        width={width}
        height={height}
        viewBox={`0 0 ${String(width)} ${String(height)}`}
        style={{ display: "block" }}
      >
        <title>{altText}</title>

        {/* Column headers (slot labels) */}
        {slots.map((slot, i) => {
          const x = ROW_HEADER_WIDTH + i * CELL_SIZE + CELL_SIZE / 2;
          const isRecommended = i === recommendedSlotIdx;
          return (
            <g key={slot.id} data-slot-header={slot.id}>
              {isRecommended && (
                <rect
                  x={ROW_HEADER_WIDTH + i * CELL_SIZE + 2}
                  y={4}
                  width={CELL_SIZE - 4}
                  height={HEADER_HEIGHT - 8}
                  rx={4}
                  fill="var(--ui-accent-soft)"
                  stroke="var(--ui-accent)"
                  strokeWidth={1}
                />
              )}
              <text
                x={x}
                y={HEADER_HEIGHT / 2 - 4}
                textAnchor="middle"
                fontSize={11}
                fontWeight={isRecommended ? 700 : 600}
                fill={isRecommended ? "var(--ui-accent)" : "var(--ui-ink)"}
                style={{
                  fontFamily: "var(--font-geist-sans), ui-sans-serif, sans-serif",
                }}
              >
                {slot.label}
              </text>
              {slot.sublabel !== undefined && (
                <text
                  x={x}
                  y={HEADER_HEIGHT / 2 + 10}
                  textAnchor="middle"
                  fontSize={9}
                  fill="var(--ui-subtle)"
                  style={{
                    fontFamily:
                      "var(--font-geist-mono), ui-monospace, monospace",
                  }}
                >
                  {slot.sublabel}
                </text>
              )}
            </g>
          );
        })}

        {/* Rows */}
        {rows.map((row, rowIdx) => {
          const y = HEADER_HEIGHT + rowIdx * ROW_HEIGHT;
          return (
            <g key={row.personId} data-availability-row={row.personId}>
              {/* Row header — name + role */}
              <text
                x={12}
                y={y + ROW_HEIGHT / 2 - 2}
                fontSize={12}
                fontWeight={500}
                fill="var(--ui-ink)"
                style={{
                  fontFamily: "var(--font-geist-sans), ui-sans-serif, sans-serif",
                }}
              >
                {row.displayName}
              </text>
              {row.roleLabel !== undefined && (
                <text
                  x={12}
                  y={y + ROW_HEIGHT / 2 + 12}
                  fontSize={10}
                  fill="var(--ui-subtle)"
                  style={{
                    fontFamily:
                      "var(--font-geist-mono), ui-monospace, monospace",
                  }}
                >
                  {row.roleLabel}
                </text>
              )}
              {/* Cells */}
              {row.availability.map((status, slotIdx) => {
                const x = ROW_HEADER_WIDTH + slotIdx * CELL_SIZE;
                const cellY = y + 4;
                const cellH = ROW_HEIGHT - 8;
                const { fill, stroke, symbol, textColor } = cellStyle(status);
                const slotLabel = slots[slotIdx]?.label ?? "";
                return (
                  <g
                    key={`${row.personId}-${String(slotIdx)}`}
                    data-availability-cell
                    data-status={status}
                  >
                    <title>
                      {row.displayName}, {slotLabel} — {statusLabel(status)}
                    </title>
                    <rect
                      x={x + 2}
                      y={cellY}
                      width={CELL_SIZE - 4}
                      height={cellH}
                      rx={3}
                      fill={fill}
                      stroke={stroke}
                      strokeWidth={1}
                    />
                    <text
                      x={x + CELL_SIZE / 2}
                      y={cellY + cellH / 2 + 4}
                      textAnchor="middle"
                      fontSize={14}
                      fill={textColor}
                      style={{
                        fontFamily:
                          "var(--font-geist-mono), ui-monospace, monospace",
                      }}
                    >
                      {symbol}
                    </text>
                  </g>
                );
              })}
            </g>
          );
        })}

        {/* Totals row */}
        <g data-availability-totals>
          <text
            x={12}
            y={HEADER_HEIGHT + rows.length * ROW_HEIGHT + TOTALS_HEIGHT / 2 + 4}
            fontSize={11}
            fontWeight={600}
            fill="var(--ui-muted)"
            style={{
              fontFamily: "var(--font-geist-sans), ui-sans-serif, sans-serif",
              letterSpacing: "0.04em",
              textTransform: "uppercase",
            }}
          >
            Available
          </text>
          {totals.map((total, i) => {
            const x = ROW_HEADER_WIDTH + i * CELL_SIZE + CELL_SIZE / 2;
            const y =
              HEADER_HEIGHT + rows.length * ROW_HEIGHT + TOTALS_HEIGHT / 2 + 4;
            const isRecommended = i === recommendedSlotIdx;
            return (
              <text
                key={`total-${String(i)}`}
                x={x}
                y={y}
                textAnchor="middle"
                fontSize={12}
                fontWeight={isRecommended ? 700 : 500}
                fill={
                  isRecommended ? "var(--ui-accent)" : "var(--ui-ink)"
                }
                style={{
                  fontFamily:
                    "var(--font-geist-mono), ui-monospace, monospace",
                }}
              >
                {String(total.available)}/{String(total.total)}
              </text>
            );
          })}
        </g>
      </svg>
    </div>
  );
}
