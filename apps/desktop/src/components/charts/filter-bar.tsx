"use client";

import { useStudentFilter } from "./student-filter-context";

export type PhaseOption = { id: string; name: string; startedOn: string };

/**
 * Filter chip strip — date range + phase picker + reset. Inline above
 * the chart, no separate card. Writes to StudentFilterContext; every
 * chart that reads from the context updates on change.
 */
export function FilterBar({ phases }: { phases: PhaseOption[] }) {
  const { state, dispatch } = useStudentFilter();
  const active =
    state.startDate || state.endDate || state.phaseId ? true : false;
  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: 8,
        marginBottom: 12,
      }}
    >
      <Chip label="From">
        <input
          type="date"
          value={state.startDate ?? ""}
          onChange={(e) =>
            dispatch({
              type: "set-range",
              startDate: e.target.value || null,
              endDate: state.endDate,
            })
          }
          style={inputStyle}
        />
      </Chip>
      <Chip label="To">
        <input
          type="date"
          value={state.endDate ?? ""}
          onChange={(e) =>
            dispatch({
              type: "set-range",
              startDate: state.startDate,
              endDate: e.target.value || null,
            })
          }
          style={inputStyle}
        />
      </Chip>
      {phases.length > 0 ? (
        <Chip label="Phase">
          <select
            value={state.phaseId ?? ""}
            onChange={(e) =>
              dispatch({ type: "set-phase", phaseId: e.target.value || null })
            }
            style={inputStyle}
          >
            <option value="">All</option>
            {phases.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} (from {p.startedOn})
              </option>
            ))}
          </select>
        </Chip>
      ) : null}
      {active ? (
        <button
          type="button"
          onClick={() => dispatch({ type: "reset" })}
          style={{
            background: "transparent",
            border: "1px solid var(--color-hairline)",
            borderRadius: 999,
            padding: "4px 10px",
            fontSize: 12,
            color: "var(--color-muted)",
            cursor: "pointer",
          }}
        >
          Reset
        </button>
      ) : null}
    </div>
  );
}

const inputStyle = {
  background: "transparent",
  border: "none",
  outline: "none",
  fontSize: 12,
  color: "var(--color-ink)",
  fontFamily: "var(--font-geist-mono, monospace)",
  fontVariantNumeric: "tabular-nums" as const,
  minWidth: 0,
  width: 96,
  padding: 0,
  // Hide the native calendar-picker indicator on dates so the chip-style
  // wrapper is the visible affordance; users click anywhere in the chip
  // to open the picker. Keep the native control accessible.
  colorScheme: "light" as const,
};

function Chip({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        background: "var(--color-surface)",
        border: "1px solid var(--color-hairline)",
        borderRadius: 999,
        padding: "4px 10px",
      }}
    >
      <span
        style={{
          fontSize: 10,
          fontWeight: 500,
          textTransform: "uppercase",
          letterSpacing: "0.1em",
          color: "var(--color-muted)",
        }}
      >
        {label}
      </span>
      {children}
    </span>
  );
}
