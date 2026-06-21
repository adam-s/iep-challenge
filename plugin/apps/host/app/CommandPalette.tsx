"use client";

/**
 * CommandPalette — Cmd-K search across students + meetings.
 *
 * Iter 46 (polish list). The topbar search bar was a placeholder
 * div with the ⌘K hint but no functionality. This wires it up:
 *   - Cmd-K (or click on the search div) opens the palette
 *   - Type to fuzzy-match students by name + meetings by student name
 *   - Arrow keys + Enter to navigate, Esc to close
 *   - Results link directly to the relevant surface
 *
 * Server passes the searchable index down via props (students +
 * meetings). The palette is purely a client filter; no API call
 * per keystroke. Fine at our scale (30 students, 30 meetings).
 */
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  CalendarDays,
  GraduationCap,
  Search,
} from "lucide-react";

export interface CommandPaletteIndex {
  readonly students: ReadonlyArray<{
    readonly id: string;
    readonly displayName: string;
    readonly grade: string | null;
  }>;
  readonly meetings: ReadonlyArray<{
    readonly id: string;
    readonly studentName: string;
    readonly state: string;
  }>;
}

interface ResultRow {
  readonly kind: "student" | "meeting";
  readonly key: string;
  readonly title: string;
  readonly subtitle: string;
  readonly href: string;
}

function matches(query: string, text: string): boolean {
  if (query.length === 0) return true;
  return text.toLowerCase().includes(query.toLowerCase());
}

function buildResults(
  index: CommandPaletteIndex,
  query: string,
  limit = 12,
): ReadonlyArray<ResultRow> {
  const out: ResultRow[] = [];
  for (const s of index.students) {
    if (out.length >= limit) break;
    if (matches(query, s.displayName)) {
      out.push({
        kind: "student",
        key: `student-${s.id}`,
        title: s.displayName,
        subtitle: s.grade !== null ? `Grade ${s.grade}` : "Student",
        href: "/students",
      });
    }
  }
  for (const m of index.meetings) {
    if (out.length >= limit) break;
    if (matches(query, m.studentName)) {
      out.push({
        kind: "meeting",
        key: `meeting-${m.id}`,
        title: m.studentName,
        subtitle: `Meeting · ${m.state.replace(/_/g, " ")}`,
        href: `/meetings/${m.id}`,
      });
    }
  }
  return out;
}

export function CommandPalette(props: {
  readonly index: CommandPaletteIndex;
  /** Placeholder text mirrored into the topbar trigger. */
  readonly placeholder?: string;
}): ReactNode {
  const placeholder = props.placeholder ?? "Search…";
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const results = useMemo(
    () => buildResults(props.index, query),
    [props.index, query],
  );

  // Global keyboard listener: Cmd-K / Ctrl-K to open.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(true);
      } else if (e.key === "Escape" && open) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // Reset state + focus input when opened.
  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActiveIdx(0);
    setTimeout(() => inputRef.current?.focus(), 0);
  }, [open]);

  const handleNav = useCallback(
    (e: React.KeyboardEvent): void => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIdx((i) => Math.min(i + 1, Math.max(0, results.length - 1)));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIdx((i) => Math.max(0, i - 1));
      } else if (e.key === "Enter") {
        e.preventDefault();
        const pick = results[activeIdx];
        if (pick !== undefined) {
          window.location.href = pick.href;
        }
      }
    },
    [results, activeIdx],
  );

  return (
    <>
      {/* Topbar trigger — replaces the static placeholder. */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        data-command-palette-trigger
        className="hidden md:flex min-w-0 max-w-md flex-1 items-center gap-2 rounded-md bg-canvas-soft-2 px-3 py-1.5 text-muted transition-colors hover:bg-canvas-soft"
        aria-label="Open search"
      >
        <Search size={14} strokeWidth={1.75} />
        <span className="truncate text-body">{placeholder}</span>
        <span className="ml-auto font-mono text-label text-muted">⌘K</span>
      </button>

      {open && (
        <>
          <div
            onClick={() => setOpen(false)}
            data-command-palette-backdrop
            className="fixed inset-0 z-40 bg-black/30"
            style={{ animation: "cmdk-backdrop-in 160ms ease-out" }}
          />
          <div
            data-command-palette
            role="dialog"
            aria-modal="true"
            aria-label="Search"
            className="fixed left-1/2 top-[12vh] z-50 w-[min(560px,calc(100vw-2rem))] -translate-x-1/2 overflow-hidden rounded-xl border border-hairline bg-surface shadow-2xl"
            style={{ animation: "cmdk-in 180ms cubic-bezier(0.16, 1, 0.3, 1)" }}
          >
            <div className="flex items-center gap-2 border-b border-hairline px-4 py-3">
              <Search size={14} strokeWidth={1.75} className="text-muted" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActiveIdx(0);
                }}
                onKeyDown={handleNav}
                placeholder="Find students or meetings…"
                className="flex-1 bg-transparent text-body text-ink outline-none"
                data-command-palette-input
              />
              <kbd className="font-mono text-micro text-subtle">Esc</kbd>
            </div>
            <ul
              className="max-h-[60vh] overflow-y-auto py-1.5"
              role="listbox"
            >
              {results.length === 0 ? (
                <li className="px-4 py-6 text-center text-body text-subtle">
                  No matches for{" "}
                  <span className="text-ink">"{query}"</span>
                </li>
              ) : (
                results.map((r, i) => {
                  const Icon =
                    r.kind === "student" ? GraduationCap : CalendarDays;
                  const isActive = i === activeIdx;
                  return (
                    <li key={r.key} role="option" aria-selected={isActive}>
                      <a
                        href={r.href}
                        data-command-palette-result={r.key}
                        data-active={isActive ? "true" : "false"}
                        onMouseEnter={() => setActiveIdx(i)}
                        className={`flex items-center gap-3 px-4 py-2.5 text-ink ${isActive ? "bg-accent-soft" : ""}`}
                      >
                        <Icon
                          size={15}
                          strokeWidth={1.75}
                          className={isActive ? "text-accent" : "text-muted"}
                        />
                        <span className="flex flex-col leading-tight">
                          <span className="text-body font-medium">
                            {r.title}
                          </span>
                          <span className="text-label text-subtle">
                            {r.subtitle}
                          </span>
                        </span>
                      </a>
                    </li>
                  );
                })
              )}
            </ul>
            <div className="flex items-center gap-3 border-t border-hairline px-4 py-2 text-micro text-subtle">
              <span>
                <kbd className="font-mono">↑↓</kbd> navigate
              </span>
              <span>
                <kbd className="font-mono">↵</kbd> open
              </span>
              <span>
                <kbd className="font-mono">esc</kbd> close
              </span>
              <span className="ml-auto">
                {String(results.length)} result
                {results.length === 1 ? "" : "s"}
              </span>
            </div>
          </div>
          <style>{`
            @keyframes cmdk-backdrop-in {
              from { opacity: 0; } to { opacity: 1; }
            }
            @keyframes cmdk-in {
              from { opacity: 0; transform: translate(-50%, -8px) scale(0.98); }
              to   { opacity: 1; transform: translate(-50%, 0) scale(1); }
            }
          `}</style>
        </>
      )}
    </>
  );
}
