"use client";

/**
 * SearchBar — search-as-filter input for /feed (M5b).
 *
 * Reads/writes the `q` query param. Typing updates the URL
 * via router.push, which re-renders the server component
 * with the new search filter applied. Debounced (~200ms) so
 * we don't fire a navigation on every keystroke.
 */
import { useEffect, useState } from "react";
import { useNavigation } from "@plugin/ui";

export interface SearchBarProps {
  readonly initialQuery: string;
  readonly basePath: string;
}

export function SearchBar(props: SearchBarProps): React.ReactElement {
  const router = useNavigation();
  const [value, setValue] = useState(props.initialQuery);

  useEffect(() => {
    setValue(props.initialQuery);
  }, [props.initialQuery]);

  useEffect(() => {
    const handle = setTimeout(() => {
      if (value === props.initialQuery) return;
      const url = new URL(props.basePath, "http://localhost");
      // Re-apply any non-search params from the current path
      // by parsing them out of basePath; basePath includes the
      // current ?folder= / ?student=. We append/replace q.
      const params = new URLSearchParams(url.search);
      if (value.length > 0) {
        params.set("q", value);
      } else {
        params.delete("q");
      }
      const qs = params.toString();
      router.push(`${url.pathname}${qs.length > 0 ? `?${qs}` : ""}`);
    }, 220);
    return () => clearTimeout(handle);
  }, [value, props.basePath, props.initialQuery, router]);

  return (
    <input
      type="search"
      value={value}
      onChange={(e) => setValue(e.currentTarget.value)}
      placeholder="Search messages, names, subjects…"
      className="w-full rounded-md border px-3 py-1.5"
      style={{
        background: "var(--ui-surface)",
        borderColor: "var(--ui-hairline)",
        color: "var(--ui-ink)",
        fontSize: "var(--ui-text-meta)",
      }}
    />
  );
}
