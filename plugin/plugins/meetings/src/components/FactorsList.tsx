"use client";

/**
 * FactorsList — the §300.324(a)(2) special-factors checklist for a
 * meeting. Each factor row shows the label, the considered state
 * (checked/unchecked), and an optional onToggle callback for
 * interactive forms.
 */
import type { ChangeEventHandler, ReactNode } from "react";
import { Card, EmptyState } from "@plugin/ui";

export interface FactorRow {
  readonly id: string;
  readonly label: string;
  readonly considered: boolean;
}

export interface FactorsListProps {
  rows: readonly FactorRow[];
  /** Optional change handler. When provided, each row renders an
   * interactive checkbox; when undefined, the row is read-only. */
  onToggle?: (id: string, considered: boolean) => void;
}

export function FactorsList({ rows, onToggle }: FactorsListProps): ReactNode {
  if (rows.length === 0) {
    return (
      <EmptyState
        title="No special factors configured"
        description="IDEA §300.324(a)(2) special factors (behavior, ELL, braille, communication, assistive tech) populate from the district's factor catalog."
      />
    );
  }
  return (
    <ul className="flex flex-col gap-2">
      {rows.map((row) => {
        const handler: ChangeEventHandler<HTMLInputElement> | undefined =
          onToggle !== undefined
            ? (e) => onToggle(row.id, e.target.checked)
            : undefined;
        return (
          <Card
            as="li"
            key={row.id}
            className="flex items-center gap-3 px-4 py-2.5"
          >
            <input
              type="checkbox"
              checked={row.considered}
              disabled={handler === undefined}
              onChange={handler}
              aria-label={row.label}
              style={{ accentColor: "var(--ui-accent)" }}
            />
            <div
              className="flex-1 text-sm text-ink"
              
            >
              {row.label}
            </div>
            <span
              className="text-label"
              style={{
                color: row.considered
                  ? "var(--ui-data)"
                  : "var(--ui-subtle)",
              }}
            >
              {row.considered ? "Considered" : "Not yet"}
            </span>
          </Card>
        );
      })}
    </ul>
  );
}
