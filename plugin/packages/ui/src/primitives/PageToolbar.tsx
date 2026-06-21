"use client";

/**
 * PageToolbar — the strip above every data table (iter 78).
 *
 * The canonical "tour-guide" composition for an admin list page:
 *
 *   ┌────────────────────────────────────────────────────────────┐
 *   │ [search…………………………]  [Filter ▾] [Filter ▾]  ◷ [+ Add]      │
 *   └────────────────────────────────────────────────────────────┘
 *
 * Slots:
 *   - leadingSearch — controlled `<input type="search">`; consumer
 *     owns the state + filters their rows
 *   - filterChips — array of toggleable chips (e.g. status filter)
 *   - densityToggle — optional 3-icon density picker
 *   - actions — right-aligned slot for primary CTA + overflow menu
 *
 * No hard couplings to DataTable — a consumer can render this above
 * any list/grid surface and own the filtering themselves.
 */
import type { ChangeEvent, ReactNode } from "react";

export interface PageToolbarFilterChip {
  readonly id: string;
  readonly label: string;
  readonly active: boolean;
  readonly onClick: () => void;
  readonly count?: number;
}

export interface PageToolbarProps {
  readonly searchValue: string;
  readonly onSearchChange: (next: string) => void;
  readonly searchPlaceholder?: string;
  readonly filterChips?: readonly PageToolbarFilterChip[];
  readonly densityToggle?: ReactNode;
  readonly actions?: ReactNode;
}

export function PageToolbar(props: PageToolbarProps): React.ReactElement {
  return (
    <div
      className="flex flex-wrap items-center gap-2 border-b px-4 py-2"
      style={{
        borderColor: "var(--ui-hairline)",
        background: "var(--ui-surface)",
      }}
      data-page-toolbar
    >
      <div className="relative">
        <input
          type="search"
          value={props.searchValue}
          onChange={(e: ChangeEvent<HTMLInputElement>) =>
            props.onSearchChange(e.target.value)
          }
          placeholder={props.searchPlaceholder ?? "Search…"}
          className="w-72 rounded-md border bg-transparent px-3 py-1.5 text-sm outline-none transition-shadow focus:ring-2 focus:ring-[var(--ui-focus-ring-color)]"
          style={{
            borderColor: "var(--ui-hairline)",
            color: "var(--ui-ink)",
          }}
        />
      </div>
      {props.filterChips !== undefined && props.filterChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-1">
          {props.filterChips.map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={chip.onClick}
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-label font-medium transition-colors"
              style={{
                background: chip.active
                  ? "var(--ui-accent-soft)"
                  : "transparent",
                color: chip.active
                  ? "var(--ui-accent-strong)"
                  : "var(--ui-muted)",
                border: `1px solid ${chip.active ? "var(--ui-accent-soft-border)" : "var(--ui-hairline)"}`,
              }}
            >
              <span>{chip.label}</span>
              {chip.count !== undefined && (
                <span className="text-subtle">
                  {chip.count}
                </span>
              )}
            </button>
          ))}
        </div>
      )}
      <div className="ml-auto flex items-center gap-2">
        {props.densityToggle}
        {props.actions}
      </div>
    </div>
  );
}

/**
 * DensityToggle — 3-icon density picker, designed to slot into
 * PageToolbar's densityToggle slot. Controlled (consumer owns the
 * value + persistence).
 */
export type DensityValue = "compact" | "regular" | "relaxed";

export interface DensityToggleProps {
  readonly value: DensityValue;
  readonly onChange: (next: DensityValue) => void;
}

export function DensityToggle(props: DensityToggleProps): React.ReactElement {
  const options: ReadonlyArray<{
    v: DensityValue;
    label: string;
    bars: number;
  }> = [
    { v: "compact", label: "Compact", bars: 5 },
    { v: "regular", label: "Regular", bars: 4 },
    { v: "relaxed", label: "Relaxed", bars: 3 },
  ];
  return (
    <div
      className="inline-flex items-center gap-0.5 rounded-md border p-0.5 border-hairline"
      
      role="radiogroup"
      aria-label="Row density"
    >
      {options.map((opt) => {
        const active = opt.v === props.value;
        return (
          <button
            key={opt.v}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => props.onChange(opt.v)}
            title={opt.label}
            className="inline-flex h-6 w-6 items-center justify-center rounded-sm transition-colors"
            style={{
              background: active
                ? "var(--ui-accent-soft)"
                : "transparent",
              color: active
                ? "var(--ui-accent-strong)"
                : "var(--ui-muted)",
            }}
          >
            <DensityGlyph bars={opt.bars} />
          </button>
        );
      })}
    </div>
  );
}

function DensityGlyph({ bars }: { bars: number }): React.ReactElement {
  // Stack of `bars` horizontal lines inside a 12x12 viewBox.
  const items = Array.from({ length: bars }, (_, i) => i);
  return (
    <svg width={12} height={12} viewBox="0 0 12 12" aria-hidden>
      {items.map((i) => {
        const y = 2 + (i * 8) / Math.max(bars - 1, 1);
        return (
          <line
            key={i}
            x1={2}
            x2={10}
            y1={y}
            y2={y}
            stroke="currentColor"
            strokeWidth={1.2}
            strokeLinecap="round"
          />
        );
      })}
    </svg>
  );
}
