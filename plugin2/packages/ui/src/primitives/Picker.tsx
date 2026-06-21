"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { useClickOutside } from "../hooks/useClickOutside.js";
import { Text } from "./Text.js";
import styles from "./Picker.module.css";

interface PickerProps<T> {
  readonly items: readonly T[];
  readonly selectedIds: readonly string[];
  readonly onChange: (ids: readonly string[]) => void;
  readonly getId: (item: T) => string;
  readonly getSearchText: (item: T) => string;
  readonly renderChip: (item: T, remove: () => void) => ReactNode;
  readonly renderOption: (item: T, isActive: boolean) => ReactNode;
  readonly placeholder?: string;
  readonly emptyHint?: { readonly empty: string; readonly noMatch: (q: string) => string };
}

export function Picker<T>(props: PickerProps<T>): ReactNode {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const byId = useMemo(() => {
    const m = new Map<string, T>();
    for (const item of props.items) m.set(props.getId(item), item);
    return m;
  }, [props.items, props.getId]);

  const selected = useMemo(() => {
    const out: T[] = [];
    for (const id of props.selectedIds) {
      const item = byId.get(id);
      if (item !== undefined) out.push(item);
    }
    return out;
  }, [props.selectedIds, byId]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const remaining = props.items.filter(
      (item) => !props.selectedIds.includes(props.getId(item)),
    );
    if (q === "") return remaining;
    return remaining.filter((item) =>
      props.getSearchText(item).toLowerCase().includes(q),
    );
  }, [query, props.items, props.selectedIds, props.getId, props.getSearchText]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query, filtered.length]);

  useClickOutside(containerRef, () => setOpen(false));

  const add = useCallback(
    (id: string) => {
      if (props.selectedIds.includes(id)) return;
      props.onChange([...props.selectedIds, id]);
      setQuery("");
      setActiveIdx(0);
      inputRef.current?.focus();
    },
    [props],
  );

  const remove = useCallback(
    (id: string) => {
      props.onChange(props.selectedIds.filter((x) => x !== id));
    },
    [props],
  );

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>): void {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActiveIdx((prev) => Math.min(prev + 1, filtered.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIdx((prev) => Math.max(prev - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = filtered[activeIdx];
      if (target !== undefined) add(props.getId(target));
    } else if (e.key === "Escape") {
      setOpen(false);
    } else if (e.key === "Backspace" && query === "" && selected.length > 0) {
      const last = selected[selected.length - 1];
      if (last !== undefined) remove(props.getId(last));
    }
  }

  const emptyText =
    query.trim() === ""
      ? (props.emptyHint?.empty ?? "No more options.")
      : (props.emptyHint?.noMatch(query.trim()) ?? `No matches for "${query.trim()}".`);

  return (
    <div ref={containerRef} className={styles.root} data-component="picker">
      <div
        className={styles.inputWrap}
        onClick={() => {
          setOpen(true);
          inputRef.current?.focus();
        }}
      >
        {selected.map((item) => {
          const id = props.getId(item);
          return (
            <span key={id} data-picker-chip="">
              {props.renderChip(item, () => remove(id))}
            </span>
          );
        })}
        <input
          ref={inputRef}
          data-component="picker-search"
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder={
            selected.length === 0
              ? (props.placeholder ?? "Search…")
              : ""
          }
          className={styles.input}
          aria-autocomplete="list"
          aria-expanded={open}
          role="combobox"
        />
      </div>

      {open && (
        <div role="listbox" className={styles.popover}>
          {filtered.length === 0 ? (
            <div className={styles.popoverEmpty}>
              <Text role="meta" as="span">
                {emptyText}
              </Text>
            </div>
          ) : (
            <ul className={styles.popoverList}>
              {filtered.map((item, idx) => {
                const id = props.getId(item);
                const active = idx === activeIdx;
                return (
                  <li
                    key={id}
                    role="option"
                    aria-selected={active}
                    onMouseEnter={() => setActiveIdx(idx)}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      add(id);
                    }}
                    className={`${styles.option} ${active ? styles["option--active"] ?? "" : ""}`}
                  >
                    {props.renderOption(item, active)}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
