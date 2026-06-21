"use client";

import { Trash2 } from "lucide-react";

/**
 * Phase history below the chart: list of phase rows (date · name ·
 * notes) with an inline "Add phase" form. Round-2 had this on the
 * goal-detail page; we extract it here as a reusable component.
 */
export function PhaseHistory({
  phases,
  addPhaseAction,
  deletePhaseFor,
}: {
  phases: Array<{ id: string; name: string; startedOn: string }>;
  addPhaseAction: (fd: FormData) => Promise<void>;
  deletePhaseFor: (phaseId: string) => Promise<void>;
}) {
  return (
    <div
      style={{
        background: "var(--color-surface)",
        border: "1px solid var(--color-hairline)",
        borderRadius: 8,
        padding: "16px 18px",
      }}
    >
      <div className="label-eyebrow" style={{ paddingBottom: 10 }}>
        Phases · {phases.length}
      </div>
      {phases.length === 0 ? (
        <p
          style={{
            fontSize: 13,
            color: "var(--color-muted)",
            margin: "0 0 12px",
          }}
        >
          No phases yet. Add one to mark an intervention change.
        </p>
      ) : (
        <ul style={{ listStyle: "none", padding: 0, margin: "0 0 12px", display: "grid", gap: 4 }}>
          {phases.map((p) => (
            <li
              key={p.id}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
                padding: "8px 12px",
                border: "1px solid var(--color-hairline)",
                borderRadius: 6,
                fontSize: 14,
              }}
            >
              <span style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <span
                  className="tabular-nums"
                  style={{
                    fontSize: 12,
                    color: "var(--color-muted)",
                    minWidth: 80,
                  }}
                >
                  {p.startedOn}
                </span>
                <span style={{ color: "var(--color-ink)" }}>{p.name}</span>
              </span>
              <form action={deletePhaseFor.bind(null, p.id)}>
                <button
                  type="submit"
                  aria-label="Delete phase"
                  style={{
                    border: "none",
                    background: "transparent",
                    color: "var(--color-subtle)",
                    cursor: "pointer",
                    padding: 4,
                  }}
                >
                  <Trash2 size={12} strokeWidth={1.75} />
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
      <form
        action={addPhaseAction}
        style={{
          display: "grid",
          gridTemplateColumns: "160px 1fr auto",
          gap: 8,
        }}
      >
        <input
          name="startedOn"
          type="date"
          required
          defaultValue={new Date().toISOString().slice(0, 10)}
          style={input}
        />
        <input
          name="name"
          required
          placeholder="Phase name — e.g., Added visual cue"
          style={input}
        />
        <button type="submit" style={btnPrimary}>
          Add phase
        </button>
      </form>
    </div>
  );
}

const input: React.CSSProperties = {
  fontSize: 14,
  padding: "8px 10px",
  color: "var(--color-ink)",
  background: "var(--color-surface)",
  border: "1px solid var(--color-hairline)",
  borderRadius: 6,
  outline: "none",
};

const btnPrimary: React.CSSProperties = {
  background: "var(--color-data)",
  color: "#ffffff",
  border: "none",
  borderRadius: 6,
  padding: "8px 14px",
  fontSize: 13,
  fontWeight: 500,
  cursor: "pointer",
};
