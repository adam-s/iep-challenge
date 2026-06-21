/**
 * Pager — the canonical paged-table footer: a "from–to of total" count on the
 * left and the page controls (prev · windowed page numbers · next) on the right.
 * Controlled — the caller owns the `page` state and refetches on `onPage`. Built
 * to drop into `ScrollTable`'s footer (a justify-between bar), so it renders its
 * two halves as siblings. Reusable across any server-paged list.
 */
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "../components/ui/button.js";

/** The visible page items — a 1-based window with ellipses for long ranges. */
function pageWindow(current: number, count: number): (number | "ellipsis")[] {
  if (count <= 7) return Array.from({ length: count }, (_, i) => i + 1);
  const items: (number | "ellipsis")[] = [1];
  const left = Math.max(2, current - 1);
  const right = Math.min(count - 1, current + 1);
  if (left > 2) items.push("ellipsis");
  for (let p = left; p <= right; p++) items.push(p);
  if (right < count - 1) items.push("ellipsis");
  items.push(count);
  return items;
}

export function Pager(props: {
  /** 1-based current page (caller-owned). */
  readonly page: number;
  readonly pageSize: number;
  readonly total: number;
  readonly onPage: (page: number) => void;
}) {
  const pageCount = Math.max(1, Math.ceil(props.total / props.pageSize));
  const current = Math.min(Math.max(1, props.page), pageCount);
  const from = props.total === 0 ? 0 : (current - 1) * props.pageSize + 1;
  const to = Math.min(current * props.pageSize, props.total);

  return (
    <>
      <span className="text-xs text-muted-foreground">
        {from}–{to} of {props.total}
      </span>
      <nav className="flex items-center gap-1" aria-label="Pagination">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Previous page"
          disabled={current === 1}
          onClick={() => props.onPage(Math.max(1, current - 1))}
        >
          <ChevronLeft className="size-4" />
        </Button>
        {pageWindow(current, pageCount).map((item, i) =>
          item === "ellipsis" ? (
            <span key={`e${String(i)}`} className="px-1.5 text-xs text-muted-foreground">
              …
            </span>
          ) : (
            <Button
              key={item}
              variant={item === current ? "secondary" : "ghost"}
              size="icon-sm"
              aria-label={`Page ${String(item)}`}
              aria-current={item === current ? "page" : undefined}
              onClick={() => props.onPage(item)}
            >
              {item}
            </Button>
          ),
        )}
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Next page"
          disabled={current === pageCount}
          onClick={() => props.onPage(Math.min(pageCount, current + 1))}
        >
          <ChevronRight className="size-4" />
        </Button>
      </nav>
    </>
  );
}
