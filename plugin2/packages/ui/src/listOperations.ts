/**
 * Generic helpers for list pages: applyQueryFilter narrows an array by
 * substring-matching a query against extracted text fields;
 * applySort returns a new array ordered by a comparator chosen from a
 * lookup. Used by every list surface that pairs with FilterBar
 * (/, /people, /matters/:m?tab=files, /messages thread list).
 *
 * Keeping the field extractors and comparator maps inline at the
 * call site keeps the per-surface vocabulary visible — the helper
 * owns only the iteration shape, not the domain meaning.
 */

export function applyQueryFilter<T>(
  items: readonly T[],
  query: string,
  fields: readonly ((item: T) => string | undefined | null)[],
): readonly T[] {
  const q = query.trim().toLowerCase();
  if (q.length === 0) return items;
  return items.filter((item) =>
    fields.some((extract) => {
      const v = extract(item);
      return typeof v === "string" && v.toLowerCase().includes(q);
    }),
  );
}

export type Comparator<T> = (a: T, b: T) => number;

export function formatFilteredCount(args: {
  readonly shown: number;
  readonly total: number;
  readonly noun: string | { readonly singular: string; readonly plural: string };
}): string {
  const { shown, total } = args;
  const label = pluralize(total, args.noun);
  return shown === total
    ? `${String(total)} ${label}`
    : `${String(shown)} of ${String(total)} ${label}`;
}

function pluralize(
  n: number,
  noun: string | { readonly singular: string; readonly plural: string },
): string {
  if (typeof noun === "string") return n === 1 ? noun : `${noun}s`;
  return n === 1 ? noun.singular : noun.plural;
}

export function appendFilterParams(
  params: URLSearchParams,
  opts: {
    readonly query?: string;
    readonly sort?: string;
    readonly defaultSort?: string;
    readonly queryParam?: string;
    readonly sortParam?: string;
  },
): URLSearchParams {
  const q = (opts.query ?? "").trim();
  if (q.length > 0) params.set(opts.queryParam ?? "q", q);
  if (opts.sort !== undefined && opts.sort !== opts.defaultSort) {
    params.set(opts.sortParam ?? "sort", opts.sort);
  }
  return params;
}

export function applySort<T>(
  items: readonly T[],
  key: string,
  comparators: Readonly<Record<string, Comparator<T>>>,
  defaultKey?: string,
): readonly T[] {
  const cmp =
    comparators[key] ?? (defaultKey !== undefined ? comparators[defaultKey] : undefined);
  if (cmp === undefined) return [...items];
  return [...items].sort(cmp);
}
