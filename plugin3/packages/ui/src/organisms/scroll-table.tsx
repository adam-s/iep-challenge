/**
 * ScrollTable — the fixed-header / scrolling-body / pinned-footer table shell.
 * Owns the fiddly mechanics so no surface re-hand-rolls them: a flex card whose
 * body is the ONLY scroll region (`min-h-0 flex-1 overflow-auto`), a sticky
 * `<thead>` with a solid background, and an optional pinned footer (the pager
 * lands here). Composes a PLAIN `<table>` directly in the scroll container —
 * NOT the `<Table>` wrapper, whose `overflow-x-auto` div would break the sticky
 * header.
 *
 * Place it inside a full-height flex column (a page does
 * `<div className="flex h-full flex-col">{header}<ScrollTable …/></div>`); the
 * shell takes `flex-1 min-h-0` so it fills the height under the page header.
 * Entity-agnostic: the caller supplies the column `<th>`s, the body `<tr>`s, and
 * the footer — see `Pager` for the canonical footer.
 */
import { type ReactNode } from "react";
import { cn } from "../lib/cn.js";
import { TableBody, TableHeader, TableRow } from "../components/ui/table.js";

export function ScrollTable(props: {
  /** The column header cells (`<TableHead>`s); wrapped in a sticky `<thead><tr>`. */
  readonly header: ReactNode;
  /** The body rows (`<TableRow>`s) — the only scrolling content. */
  readonly children: ReactNode;
  /** Pinned footer content (e.g. `<Pager />`); omit for no footer. */
  readonly footer?: ReactNode;
  readonly className?: string;
}) {
  return (
    <div className={cn("flex min-h-0 flex-1 flex-col overflow-hidden rounded-md border bg-card", props.className)}>
      <div className="min-h-0 flex-1 overflow-auto">
        <table className="w-full caption-bottom text-sm">
          <TableHeader className="sticky top-0 z-10 bg-card">
            <TableRow className="hover:bg-transparent">{props.header}</TableRow>
          </TableHeader>
          <TableBody>{props.children}</TableBody>
        </table>
      </div>
      {props.footer !== undefined ? (
        <div className="flex shrink-0 items-center justify-between gap-4 border-t px-4 py-3">{props.footer}</div>
      ) : null}
    </div>
  );
}
