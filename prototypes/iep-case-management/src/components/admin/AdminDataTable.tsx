import Link from "next/link";
import { ChevronUpIcon, ChevronDownIcon, ChevronsUpDownIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export interface AdminColumn<Row> {
  key: string;
  header: string;
  /** Render the cell content for a row. */
  render: (row: Row) => React.ReactNode;
  /** When set, the header becomes a sort link that emits ?sort=key&dir=asc|desc. */
  sortable?: boolean;
  className?: string;
  align?: "left" | "right" | "center";
}

export interface AdminTableState {
  sort?: string;
  dir?: "asc" | "desc";
  page?: number;
  q?: string;
}

export function parseAdminTableState(
  searchParams: Record<string, string | string[] | undefined>,
): AdminTableState {
  const get = (k: string) => {
    const v = searchParams[k];
    return Array.isArray(v) ? v[0] : v;
  };
  const dirRaw = get("dir");
  const dir = dirRaw === "asc" || dirRaw === "desc" ? dirRaw : undefined;
  const pageRaw = get("page");
  const pageNum = pageRaw ? Number.parseInt(pageRaw, 10) : 1;
  return {
    sort: get("sort") ?? undefined,
    dir,
    page: Number.isFinite(pageNum) && pageNum > 0 ? pageNum : 1,
    q: get("q") ?? undefined,
  };
}

function buildHref(baseHref: string, params: Record<string, string | number | undefined>): string {
  const usp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === "") continue;
    usp.set(k, String(v));
  }
  const s = usp.toString();
  return s ? `${baseHref}?${s}` : baseHref;
}

export function AdminDataTable<Row>({
  columns,
  rows,
  total,
  pageSize,
  state,
  baseHref,
  rowHref,
  emptyHint = "No rows match the current filters.",
  caption,
  searchable = true,
  searchPlaceholder = "Search…",
}: {
  columns: AdminColumn<Row>[];
  rows: Row[];
  total: number;
  pageSize: number;
  state: AdminTableState;
  baseHref: string;
  rowHref?: (row: Row) => string;
  emptyHint?: string;
  caption?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
}) {
  const page = state.page ?? 1;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const start = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);

  return (
    <div className="flex flex-col gap-3">
      {searchable ? (
        <form action={baseHref} method="get" className="flex items-center gap-2">
          {/* Preserve sort + dir while searching */}
          {state.sort ? <input type="hidden" name="sort" value={state.sort} /> : null}
          {state.dir ? <input type="hidden" name="dir" value={state.dir} /> : null}
          <input
            type="search"
            name="q"
            defaultValue={state.q ?? ""}
            placeholder={searchPlaceholder}
            className="w-full max-w-sm rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm shadow-sm placeholder:text-zinc-400 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-zinc-700 dark:bg-zinc-900"
          />
          <button
            type="submit"
            className="rounded-md bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-50 hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            Search
          </button>
          {state.q ? (
            <Link
              href={buildHref(baseHref, { sort: state.sort, dir: state.dir })}
              className="text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
            >
              Clear
            </Link>
          ) : null}
          <span className="ml-auto text-xs text-zinc-500 tabular-nums">
            {total === 0 ? "0 rows" : `${start.toLocaleString()}–${end.toLocaleString()} of ${total.toLocaleString()}`}
          </span>
        </form>
      ) : null}

      <div className="overflow-hidden rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <table className="w-full border-collapse text-left text-sm">
          {caption ? <caption className="sr-only">{caption}</caption> : null}
          <thead className="bg-zinc-50 text-zinc-600 dark:bg-zinc-900/80 dark:text-zinc-400">
            <tr className="border-b border-zinc-200 dark:border-zinc-800">
              {columns.map((c) => {
                const align = c.align === "right" ? "text-right" : c.align === "center" ? "text-center" : "text-left";
                if (!c.sortable) {
                  return (
                    <th
                      key={c.key}
                      scope="col"
                      className={cn("px-3 py-2 text-[11px] font-semibold uppercase tracking-wider", align, c.className)}
                    >
                      {c.header}
                    </th>
                  );
                }
                const isActive = state.sort === c.key;
                const nextDir: "asc" | "desc" = isActive && state.dir === "asc" ? "desc" : "asc";
                const Icon = isActive
                  ? state.dir === "asc"
                    ? ChevronUpIcon
                    : ChevronDownIcon
                  : ChevronsUpDownIcon;
                return (
                  <th
                    key={c.key}
                    scope="col"
                    className={cn("px-3 py-2 text-[11px] font-semibold uppercase tracking-wider", align, c.className)}
                  >
                    <Link
                      href={buildHref(baseHref, {
                        sort: c.key,
                        dir: nextDir,
                        q: state.q,
                        page: 1,
                      })}
                      className={cn(
                        "inline-flex items-center gap-1 hover:text-zinc-900 dark:hover:text-zinc-100",
                        isActive && "text-zinc-900 dark:text-zinc-100",
                      )}
                    >
                      {c.header}
                      <Icon className="size-3" aria-hidden />
                    </Link>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-3 py-8 text-center text-sm text-zinc-500">
                  {emptyHint}
                </td>
              </tr>
            ) : (
              rows.map((row, idx) => {
                const href = rowHref?.(row);
                return (
                  <tr
                    key={idx}
                    className={cn(
                      "border-b border-zinc-100 last:border-b-0 align-top dark:border-zinc-800/80",
                      href && "hover:bg-indigo-50/50 dark:hover:bg-indigo-950/20",
                    )}
                  >
                    {columns.map((c) => {
                      const align =
                        c.align === "right" ? "text-right" : c.align === "center" ? "text-center" : "text-left";
                      const cell = c.render(row);
                      const inner =
                        href ? (
                          <Link href={href} className="block w-full px-3 py-2 text-zinc-800 dark:text-zinc-200">
                            {cell}
                          </Link>
                        ) : (
                          <div className="px-3 py-2 text-zinc-800 dark:text-zinc-200">{cell}</div>
                        );
                      return (
                        <td key={c.key} className={cn("p-0", align, c.className)}>
                          {inner}
                        </td>
                      );
                    })}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {pageCount > 1 ? (
        <div className="flex items-center justify-between text-xs text-zinc-500">
          <div>
            Page {page.toLocaleString()} of {pageCount.toLocaleString()}
          </div>
          <div className="flex items-center gap-2">
            <PageLink
              baseHref={baseHref}
              state={state}
              targetPage={Math.max(1, page - 1)}
              disabled={page <= 1}
              label="Previous"
            />
            <PageLink
              baseHref={baseHref}
              state={state}
              targetPage={Math.min(pageCount, page + 1)}
              disabled={page >= pageCount}
              label="Next"
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}

function PageLink({
  baseHref,
  state,
  targetPage,
  disabled,
  label,
}: {
  baseHref: string;
  state: AdminTableState;
  targetPage: number;
  disabled: boolean;
  label: string;
}) {
  const cls =
    "rounded-md border border-zinc-300 px-2 py-1 dark:border-zinc-700 " +
    (disabled
      ? "pointer-events-none opacity-40"
      : "hover:bg-zinc-100 dark:hover:bg-zinc-800");
  if (disabled) {
    return <span className={cls}>{label}</span>;
  }
  return (
    <Link
      href={buildHref(baseHref, {
        sort: state.sort,
        dir: state.dir,
        q: state.q,
        page: targetPage === 1 ? undefined : targetPage,
      })}
      className={cls}
    >
      {label}
    </Link>
  );
}
