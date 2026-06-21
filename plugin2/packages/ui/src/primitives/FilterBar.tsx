"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ReactNode,
} from "react";
import { TextInput } from "./TextInput.js";
import styles from "./FilterBar.module.css";

export interface SortOption {
  readonly value: string;
  readonly label: string;
}

interface FilterBarProps {
   
  readonly queryParam?: string;
   
  readonly sortParam?: string;
  readonly searchPlaceholder?: string;
  readonly sortOptions: readonly SortOption[];
  readonly defaultSort?: string;
   
  readonly debounceMs?: number;
}

const SEARCH_ICON = (
  <svg
    width={14}
    height={14}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <circle cx="11" cy="11" r="7" />
    <line x1="20" y1="20" x2="16.65" y2="16.65" />
  </svg>
);

export function FilterBar(props: FilterBarProps): ReactNode {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const queryParam = props.queryParam ?? "q";
  const sortParam = props.sortParam ?? "sort";
  const debounceMs = props.debounceMs ?? 200;

  const urlQuery = sp?.get(queryParam) ?? "";
  const urlSort = sp?.get(sortParam) ?? props.defaultSort ?? props.sortOptions[0]?.value ?? "";

  const [query, setQuery] = useState(urlQuery);
  useEffect(() => {
    setQuery(urlQuery);
  }, [urlQuery]);

  const writeUrl = useCallback(
    (next: Record<string, string | null>) => {
      const params = new URLSearchParams(sp?.toString() ?? "");
      for (const [k, v] of Object.entries(next)) {
        if (v === null || v === "") params.delete(k);
        else params.set(k, v);
      }
      const qs = params.toString();
      router.replace(qs.length > 0 ? `${pathname}?${qs}` : pathname, {
        scroll: false,
      });
    },
    [pathname, router, sp],
  );

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    return () => {
      if (debounceRef.current !== null) clearTimeout(debounceRef.current);
    };
  }, []);

  const onSearchChange = useCallback(
    (value: string) => {
      setQuery(value);
      if (debounceRef.current !== null) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => {
        writeUrl({ [queryParam]: value });
      }, debounceMs);
    },
    [queryParam, debounceMs, writeUrl],
  );

  const onSearchClear = useCallback(() => {
    setQuery("");
    if (debounceRef.current !== null) clearTimeout(debounceRef.current);
    writeUrl({ [queryParam]: null });
  }, [queryParam, writeUrl]);

  const onSortChange = useCallback(
    (e: ChangeEvent<HTMLSelectElement>) => {
      const v = e.target.value;
      writeUrl({
        [sortParam]: v === (props.defaultSort ?? props.sortOptions[0]?.value) ? null : v,
      });
    },
    [sortParam, writeUrl, props.defaultSort, props.sortOptions],
  );

  const selectId = useMemo(
    () => `filterbar-sort-${sortParam}`,
    [sortParam],
  );

  return (
    <div data-component="filter-bar" className={styles.bar}>
      <div className={styles.searchSlot}>
        <TextInput
          type="search"
          value={query}
          onChange={onSearchChange}
          onClear={onSearchClear}
          placeholder={props.searchPlaceholder ?? "Search…"}
          leadingIcon={SEARCH_ICON}
          ariaLabel={props.searchPlaceholder ?? "Search"}
          name={queryParam}
        />
      </div>
      <div className={styles.sortSlot}>
        <label htmlFor={selectId} className={styles.sortLabel}>
          Sort
        </label>
        <select
          id={selectId}
          data-component="filter-bar-sort"
          className={styles.sortSelect}
          value={urlSort}
          onChange={onSortChange}
        >
          {props.sortOptions.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
