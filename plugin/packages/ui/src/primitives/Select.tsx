"use client";

/**
 * Select — custom dropdown primitive (FAANG-tier polish, 2026).
 *
 * Replaces native <select> across forms. Native selects render with
 * the OS chevron + OS focus ring + OS font — the single loudest
 * "this is a wireframe" signal in web UI. This primitive owns the
 * rendering: custom chevron, custom focus ring (var(--ui-accent)),
 * Geist typography, full keyboard support, optional search-as-you-
 * type, optional per-option avatar + sublabel.
 *
 * Headless: behavior here, no domain coupling. Pure visual API.
 *
 * Design choices:
 *   - Single-select only (multi-select can come later as `Select`
 *     with `multiple` prop; deferred until a real consumer needs it).
 *   - Trigger is a button styled like a TextInput so forms feel
 *     consistent across input + select.
 *   - Menu is rendered into a portal-less absolutely-positioned
 *     div (no Radix dep). This keeps the bundle small and the
 *     server-render surface trivial (the menu is hidden until open).
 *   - Keyboard: ArrowUp/Down + Enter + Esc + typeahead.
 *   - When `searchable=true`, an inline filter input appears at the
 *     top of the menu and rows filter live.
 *   - Optional `renderOption` slot for rich rows (avatar + name +
 *     muted sublabel) — e.g. the participant picker in /admin/
 *     assignments shows "Casey Liu — case_manager" with an avatar.
 */
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";

export interface SelectOption<T extends string = string> {
  readonly value: T;
  readonly label: string;
  /** Optional muted sublabel (e.g. role, id, kind). */
  readonly sublabel?: string;
  /** Disable a single option. */
  readonly disabled?: boolean;
}

export interface SelectProps<T extends string = string> {
  readonly name?: string;
  readonly value: T | "";
  readonly onChange: (next: T) => void;
  readonly options: ReadonlyArray<SelectOption<T>>;
  readonly placeholder?: string;
  readonly disabled?: boolean;
  readonly searchable?: boolean;
  readonly ariaLabel?: string;
  /** Optional custom row renderer. Default: label + sublabel stack. */
  readonly renderOption?: (opt: SelectOption<T>) => ReactNode;
}

export function Select<T extends string = string>(
  props: SelectProps<T>,
): ReactNode {
  const {
    name,
    value,
    onChange,
    options,
    placeholder = "Select…",
    disabled = false,
    searchable = false,
    ariaLabel,
    renderOption,
  } = props;

  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [query, setQuery] = useState("");
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const listRef = useRef<HTMLUListElement | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const listboxId = useId();

  const filtered = useMemo(() => {
    if (!searchable || query.length === 0) return options;
    const q = query.toLowerCase();
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        (o.sublabel?.toLowerCase().includes(q) ?? false),
    );
  }, [options, query, searchable]);

  const selected = options.find((o) => o.value === value);

  const close = useCallback(() => {
    setOpen(false);
    setQuery("");
    setActiveIndex(-1);
    triggerRef.current?.focus();
  }, []);

  // Close on outside click.
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent): void => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery("");
        setActiveIndex(-1);
      }
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  // When opening, seed activeIndex to the selected row.
  useEffect(() => {
    if (open) {
      const idx = filtered.findIndex((o) => o.value === value);
      setActiveIndex(idx >= 0 ? idx : 0);
    }
  }, [open, filtered, value]);

  const commit = (opt: SelectOption<T>): void => {
    if (opt.disabled === true) return;
    onChange(opt.value);
    close();
  };

  const onTriggerKey = (e: KeyboardEvent<HTMLButtonElement>): void => {
    if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      setOpen(true);
    }
  };

  const onListKey = (e: KeyboardEvent<HTMLDivElement>): void => {
    if (e.key === "Escape") {
      e.preventDefault();
      close();
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => Math.min(filtered.length - 1, i + 1));
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => Math.max(0, i - 1));
      return;
    }
    if (e.key === "Home") {
      e.preventDefault();
      setActiveIndex(0);
      return;
    }
    if (e.key === "End") {
      e.preventDefault();
      setActiveIndex(filtered.length - 1);
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      const opt = filtered[activeIndex];
      if (opt) commit(opt);
      return;
    }
    // Typeahead — only when not searchable (searchable has its own input).
    if (!searchable && e.key.length === 1 && /[a-z0-9]/i.test(e.key)) {
      const target = e.key.toLowerCase();
      const start = activeIndex + 1;
      for (let off = 0; off < filtered.length; off++) {
        const idx = (start + off) % filtered.length;
        const opt = filtered[idx];
        if (opt && opt.label.toLowerCase().startsWith(target)) {
          setActiveIndex(idx);
          break;
        }
      }
    }
  };

  const triggerStyle: CSSProperties = {
    background: "var(--ui-surface)",
    borderColor: "var(--ui-hairline)",
    color: selected ? "var(--ui-ink)" : "var(--ui-subtle)",
  };

  const triggerLabel = selected
    ? selected.label
    : value !== "" && options.length === 0
      ? value
      : placeholder;

  return (
    <div
      ref={rootRef}
      className="relative inline-block w-full"
      data-select-root
    >
      {/* Hidden native input mirrors the value for Playwright /
          uncontrolled form harvesting. Kept in sync with `value`. */}
      {name !== undefined && (
        <input type="hidden" name={name} value={value} readOnly />
      )}
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-label={ariaLabel}
        onClick={() => !disabled && setOpen((v) => !v)}
        onKeyDown={onTriggerKey}
        className="flex w-full items-center justify-between gap-2 rounded-md border px-3 py-1.5 text-sm font-medium outline-none transition-shadow focus-visible:ring-2 focus-visible:ring-[var(--ui-focus-ring-color)]"
        style={{
          ...triggerStyle,
          opacity: disabled ? 0.5 : 1,
          cursor: disabled ? "not-allowed" : "pointer",
        }}
        data-select-trigger
      >
        <span className="truncate text-left">{triggerLabel}</span>
        <ChevronDown />
      </button>
      {open && (
        <div
          onKeyDown={onListKey}
          className="absolute left-0 right-0 z-40 mt-1 overflow-hidden rounded-md border shadow-lg"
          style={{
            background: "var(--ui-surface)",
            borderColor: "var(--ui-hairline)",
            boxShadow: "0 8px 24px -8px rgba(15, 15, 20, 0.12), 0 2px 4px -2px rgba(15, 15, 20, 0.08)",
          }}
          data-select-menu
        >
          {searchable && (
            <div
              className="border-b p-2 border-hairline"
              
            >
              <input
                autoFocus
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActiveIndex(0);
                }}
                placeholder="Filter…"
                className="w-full rounded-sm bg-transparent px-2 py-1 text-sm outline-none text-ink"
                
              />
            </div>
          )}
          <ul
            ref={listRef}
            id={listboxId}
            role="listbox"
            aria-activedescendant={
              activeIndex >= 0
                ? `${listboxId}-opt-${String(activeIndex)}`
                : undefined
            }
            tabIndex={-1}
            className="max-h-60 overflow-y-auto py-1"
          >
            {filtered.length === 0 && (
              <li
                className="px-3 py-2 text-sm text-muted"
                
                aria-disabled="true"
              >
                No matches.
              </li>
            )}
            {filtered.map((opt, idx) => {
              const isActive = idx === activeIndex;
              const isSelected = opt.value === value;
              return (
                <li
                  key={opt.value}
                  id={`${listboxId}-opt-${String(idx)}`}
                  role="option"
                  aria-selected={isSelected}
                  aria-disabled={opt.disabled === true}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    commit(opt);
                  }}
                  className="cursor-pointer px-3 py-1.5 text-sm transition-colors"
                  style={{
                    background: isActive
                      ? "var(--ui-canvas-soft)"
                      : "transparent",
                    color:
                      opt.disabled === true
                        ? "var(--ui-subtle)"
                        : "var(--ui-ink)",
                    opacity: opt.disabled === true ? 0.6 : 1,
                  }}
                >
                  {renderOption ? (
                    renderOption(opt)
                  ) : (
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate font-medium">{opt.label}</span>
                      {opt.sublabel !== undefined && (
                        <span
                          className="shrink-0 text-xs text-muted"
                          
                        >
                          {opt.sublabel}
                        </span>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

function ChevronDown(): ReactNode {
  return (
    <svg
      width={14}
      height={14}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ color: "var(--ui-muted)", flexShrink: 0 }}
      aria-hidden
    >
      <path d="M4 6l4 4 4-4" />
    </svg>
  );
}
