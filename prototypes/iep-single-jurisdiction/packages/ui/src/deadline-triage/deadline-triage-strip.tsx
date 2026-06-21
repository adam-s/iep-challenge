import * as React from "react";

export type CellIntent = "overdue" | "soon" | "month" | "ok" | "pending";

export interface DeadlineCellInput {
  label: string;
  /**
   * Internal compliance-taxonomy reference (e.g. `OBL-001`). Not rendered
   * as visible chrome — emitted as a `data-obl` attribute on the cell and
   * as the cell's `title` so the identifier is available for audit-trail
   * hooks and discoverable on hover without dominating the cell visually.
   */
  oblRef?: string;
  /** Numeric or `null` when the underlying service derivation isn't wired. */
  overdue: number | null;
  /** Due soon (this week — typically <= 7 days). */
  soon?: number | null;
  /** Click-through to the filtered queue. */
  href: string;
  /** What the deadline means in one short clause. */
  sub: string;
  /** Override intent if the cell needs to render warn even when overdue==0. */
  intentOverride?: CellIntent;
}

export interface DeadlineTriageStripProps {
  cells: DeadlineCellInput[];
  /**
   * Desktop columns. Mobile is always 2-up. Admin / specialist / teacher use
   * 4; case-manager uses 3.
   */
  cols?: 2 | 3 | 4;
  /**
   * Section aria-label. Defaults to "Statutory clock triage"; callers can
   * narrow to "Caseload statutory clocks" or "Classroom implementation
   * clocks" when the persona scope makes the broader phrasing inaccurate.
   */
  ariaLabel?: string;
  /**
   * Link component. Callers pass `Link` from `next/link` so the primitive
   * stays framework-agnostic; falls back to a plain `<a>` if omitted.
   */
  linkComponent?: React.ComponentType<{
    href: string;
    className?: string;
    style?: React.CSSProperties;
    "aria-label"?: string;
    "data-obl"?: string;
    title?: string;
    children?: React.ReactNode;
  }>;
}

function classifyCell(cell: DeadlineCellInput): CellIntent {
  if (cell.intentOverride) return cell.intentOverride;
  if (cell.overdue === null) return "pending";
  if (cell.overdue > 0) return "overdue";
  if ((cell.soon ?? 0) > 0) return "soon";
  return "ok";
}

function palette(intent: CellIntent): {
  eyebrowFg: string;
  numericFg: string;
  background: string;
  border: string;
} {
  switch (intent) {
    case "overdue":
      return {
        eyebrowFg: "var(--shell-tint-overdue-fg)",
        numericFg: "var(--shell-tint-overdue-fg)",
        background: "var(--shell-tint-overdue-bg)",
        border: "var(--shell-hairline)",
      };
    case "soon":
      return {
        eyebrowFg: "var(--shell-tint-soon-fg)",
        numericFg: "var(--shell-tint-soon-fg)",
        background: "var(--shell-tint-soon-bg)",
        border: "var(--shell-hairline)",
      };
    case "month":
      return {
        eyebrowFg: "var(--shell-tint-month-fg)",
        numericFg: "var(--shell-ink)",
        background: "var(--shell-tint-month-bg)",
        border: "var(--shell-hairline)",
      };
    case "pending":
      return {
        eyebrowFg: "var(--shell-muted)",
        numericFg: "var(--shell-muted)",
        background: "var(--shell-tint-pending-bg)",
        border: "var(--shell-hairline)",
      };
    case "ok":
    default:
      return {
        eyebrowFg: "var(--shell-muted)",
        numericFg: "var(--shell-ink)",
        background: "var(--shell-tint-ok-bg)",
        border: "var(--shell-hairline)",
      };
  }
}

// Tailwind v4 needs literal class strings at parse time, so we map cols
// through a switch rather than building the class dynamically. Keeps the
// generated CSS stable.
function gridColsClass(cols: 2 | 3 | 4): string {
  switch (cols) {
    case 2:
      return "grid grid-cols-2";
    case 3:
      return "grid grid-cols-2 md:grid-cols-3";
    case 4:
    default:
      return "grid grid-cols-2 md:grid-cols-4";
  }
}

export function DeadlineTriageStrip({
  cells,
  cols = 4,
  ariaLabel = "Statutory clock triage",
  linkComponent,
}: DeadlineTriageStripProps) {
  return (
    <section
      className="overflow-hidden rounded-lg border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
      aria-label={ariaLabel}
    >
      <div className={gridColsClass(cols)}>
        {cells.map((cell, i) => (
          <Cell
            key={cell.label}
            cell={cell}
            row={Math.floor(i / cols)}
            col={i % cols}
            total={cells.length}
            index={i}
            cols={cols}
            linkComponent={linkComponent}
          />
        ))}
      </div>
    </section>
  );
}

function Cell({
  cell,
  row,
  col,
  total,
  index,
  cols,
  linkComponent: LinkComponent,
}: {
  cell: DeadlineCellInput;
  row: number;
  col: number;
  total: number;
  index: number;
  cols: 2 | 3 | 4;
  linkComponent?: DeadlineTriageStripProps["linkComponent"];
}) {
  const intent = classifyCell(cell);
  const colors = palette(intent);
  // Border rules: hairlines between cells, no border on the bottom or
  // right edge of the grid (the section's outer ring carries that).
  const totalRows = Math.ceil(total / cols);
  const isLastCol = col === cols - 1 || index === total - 1;
  const isLastRow = row === totalRows - 1;

  const displayValue = (() => {
    if (intent === "pending") return "—";
    return cell.overdue ?? 0;
  })();

  const subline = (() => {
    if (intent === "pending") return "Coming soon · awaiting service plumbing.";
    if ((cell.soon ?? 0) > 0 && cell.overdue !== null && cell.overdue >= 0) {
      return `${cell.soon} due this week · ${cell.sub}`;
    }
    return cell.sub;
  })();

  const ariaLabel = `${cell.label}: ${displayValue} overdue${
    cell.soon != null && cell.soon > 0 ? `, ${cell.soon} due this week` : ""
  }. View queue.`;

  const className =
    "group block px-5 py-4 transition-colors hover:bg-[#f6f7fb] focus:outline-none focus-visible:bg-[#eef0fb]";
  const style: React.CSSProperties = {
    background: colors.background,
    borderRight: isLastCol ? "none" : `1px solid ${colors.border}`,
    borderBottom: isLastRow ? "none" : `1px solid ${colors.border}`,
    minHeight: 104,
  };

  const body = (
    <>
      <div className="flex items-baseline justify-between gap-2">
        <span
          className="text-[10px] font-medium uppercase tracking-[0.14em]"
          style={{ color: colors.eyebrowFg }}
        >
          {cell.label}
        </span>
      </div>
      <div className="mt-1 flex items-baseline gap-1.5">
        <span
          className="font-mono text-2xl font-semibold tabular-nums"
          style={{ color: colors.numericFg }}
        >
          {displayValue}
        </span>
        {intent === "overdue" ? (
          <span
            className="text-[10px] font-medium uppercase tracking-[0.06em]"
            style={{ color: colors.numericFg }}
          >
            overdue
          </span>
        ) : null}
      </div>
      <p
        className="mt-1 text-xs leading-relaxed"
        style={{ color: "var(--shell-muted)" }}
      >
        {subline}
      </p>
    </>
  );

  // The OBL identifier is internal compliance taxonomy — load-bearing for
  // audit-trail hooks and the per-cell click-through framework, but not
  // chrome a daily case manager should read. Keep it in the DOM via
  // `data-obl` (for testing + future audit features) and `title` (for
  // discoverable hover context), and drop the visible badge.
  const dataObl = cell.oblRef;
  const titleAttr = cell.oblRef ? `${cell.label} (${cell.oblRef})` : cell.label;

  if (LinkComponent) {
    return (
      <LinkComponent
        href={cell.href}
        className={className}
        style={style}
        aria-label={ariaLabel}
        data-obl={dataObl}
        title={titleAttr}
      >
        {body}
      </LinkComponent>
    );
  }

  return (
    <a
      href={cell.href}
      className={className}
      style={style}
      aria-label={ariaLabel}
      data-obl={dataObl}
      title={titleAttr}
    >
      {body}
    </a>
  );
}
