import type { ReactNode } from "react";

/**
 * Horizontal strip of KPI tiles with hairline dividers between them.
 * Wraps to multiple rows on narrow viewports. CR Insights pattern.
 */
export function KpiStrip({ children }: { children: ReactNode }) {
  return (
    <div
      className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5"
      style={{
        background: "var(--color-surface)",
        border: "1px solid var(--color-hairline)",
        borderRadius: 8,
        overflow: "hidden",
      }}
    >
      {children}
    </div>
  );
}
