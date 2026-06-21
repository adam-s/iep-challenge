"use client";

import {
  Fragment,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { isDefined } from "@plugin/core";
import { Text, useClickOutside } from "@plugin/ui";
import styles from "./MultiSelectPicker.module.css";

// Self-contained search-and-multi-select combobox: owns its UI state (query /
// open / activeIdx + refs), the shell markup (chip-input + popover + listbox +
// keyboard nav), and the shared styles. RecipientPicker and DocumentPicker are
// thin configs over this — they pass only what differs (how to read an id, how
// an item matches the query, an optional pre-filter, and the chip + option
// inner content as render slots). This is the encapsulation the earlier
// hook-only split missed: consumers never touch the controller, and the shell
// markup + CSS live here once instead of being copy-pasted per picker.
export interface MultiSelectPickerProps<T> {
  /** data-component base, e.g. "recipient-picker" (search input is `${name}-search`). */
  readonly name: string;
  readonly candidates: readonly T[];
  readonly selectedIds: readonly string[];
  readonly onChange: (ids: readonly string[]) => void;
  readonly getId: (item: T) => string;
  /** `query` arrives trimmed + lower-cased. */
  readonly matches: (item: T, query: string) => boolean;
  /** Applied before the query filter (e.g. document visibility). Default: keep. */
  readonly prefilter?: ((item: T) => boolean) | undefined;
  readonly placeholder?: string | undefined;
  /** Shown when there is nothing left to add (query empty). */
  readonly emptyAddedHint: string;
  /** Per-picker option layout (row vs column), composed onto the base option. */
  readonly optionClassName?: string | undefined;
  readonly renderChip: (item: T, onRemove: () => void) => ReactNode;
  readonly renderOption: (item: T) => ReactNode;
}

export function MultiSelectPicker<T>(props: MultiSelectPickerProps<T>): ReactNode {
  const { candidates, selectedIds, onChange, getId, matches, prefilter } = props;
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const byId = useMemo(() => {
    const m = new Map<string, T>();
    for (const c of candidates) m.set(getId(c), c);
    return m;
  }, [candidates, getId]);

  const selected = useMemo(
    () => selectedIds.map((id) => byId.get(id)).filter(isDefined),
    [selectedIds, byId],
  );

  const filtered = useMemo(() => {
    const selectedSet = new Set(selectedIds);
    const base = candidates.filter(
      (c) => !selectedSet.has(getId(c)) && (prefilter?.(c) ?? true),
    );
    const q = query.trim().toLowerCase();
    return q === "" ? base : base.filter((c) => matches(c, q));
  }, [candidates, selectedIds, query, getId, matches, prefilter]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query, filtered.length]);

  useClickOutside(containerRef, () => setOpen(false));

  function add(id: string): void {
    if (selectedIds.includes(id)) return;
    onChange([...selectedIds, id]);
    setQuery("");
    setActiveIdx(0);
    inputRef.current?.focus();
  }
  function remove(id: string): void {
    onChange(selectedIds.filter((x) => x !== id));
  }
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
      if (target !== undefined) add(getId(target));
    } else if (e.key === "Escape") {
      setOpen(false);
    } else if (e.key === "Backspace" && query === "" && selected.length > 0) {
      const last = selected[selected.length - 1];
      if (last !== undefined) remove(getId(last));
    }
  }

  return (
    <div ref={containerRef} data-component={props.name} className={styles.root}>
      <div
        className={styles.inputWrap}
        onClick={() => {
          setOpen(true);
          inputRef.current?.focus();
        }}
      >
        {selected.map((s) => (
          <Fragment key={getId(s)}>
            {props.renderChip(s, () => remove(getId(s)))}
          </Fragment>
        ))}
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder={selected.length === 0 ? (props.placeholder ?? "Search…") : ""}
          className={styles.input}
          data-component={`${props.name}-search`}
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
                {query.trim() === ""
                  ? props.emptyAddedHint
                  : `No matches for "${query.trim()}".`}
              </Text>
            </div>
          ) : (
            <ul className={styles.popoverList}>
              {filtered.map((c, idx) => {
                const active = idx === activeIdx;
                return (
                  <li
                    key={getId(c)}
                    role="option"
                    aria-selected={active}
                    onMouseEnter={() => setActiveIdx(idx)}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      add(getId(c));
                    }}
                    className={`${styles.option} ${props.optionClassName ?? ""} ${
                      active ? styles["option--active"] : ""
                    }`}
                  >
                    {props.renderOption(c)}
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
