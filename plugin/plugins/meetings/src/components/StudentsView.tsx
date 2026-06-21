"use client";

import { useEffect, useState, type ReactNode } from "react";
import { LayoutGrid, Rows3 } from "lucide-react";
import { Avatar, MetaList, avatarColorFor, initialsOf } from "@plugin/ui";
import type { StoredStudent } from "../store.js";

/**
 * StudentsView — view-toggle wrapper for the /students roster.
 *
 * Iter 50. Same data, two presentations: a card grid (visual,
 * good for browsing 5-30 children) and a table (dense, good for
 * a CM with a 25-student caseload who wants to scan grades and
 * languages at a glance). The toggle is a small segmented icon
 * group in the page header; the choice persists per-browser via
 * localStorage so a CM who lives in table view stays there.
 */

export interface StudentsViewProps {
  readonly students: readonly StoredStudent[];
}

type ViewMode = "cards" | "table";
const STORAGE_KEY = "plugin.students.view";

function isViewMode(v: string | null): v is ViewMode {
  return v === "cards" || v === "table";
}

export function StudentsView(props: StudentsViewProps): ReactNode {
  // Default to cards — more inviting for first-time visitors. Hydrate
  // from localStorage in an effect to avoid an SSR/CSR mismatch.
  const [view, setView] = useState<ViewMode>("cards");
  useEffect(() => {
    if (typeof window === "undefined") return;
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (isViewMode(stored)) setView(stored);
  }, []);

  function pick(next: ViewMode): void {
    setView(next);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY, next);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-end">
        <ViewToggle value={view} onChange={pick} />
      </div>
      {view === "cards" ? (
        <CardsView students={props.students} />
      ) : (
        <TableView students={props.students} />
      )}
    </div>
  );
}

function ViewToggle(props: {
  value: ViewMode;
  onChange: (next: ViewMode) => void;
}): ReactNode {
  return (
    <div
      role="group"
      aria-label="Switch view"
      data-students-view-toggle
      className="inline-flex overflow-hidden rounded-md border border-hairline"
    >
      <ToggleButton
        active={props.value === "cards"}
        onClick={() => props.onChange("cards")}
        label="Card view"
      >
        <LayoutGrid size={14} strokeWidth={1.75} />
      </ToggleButton>
      <ToggleButton
        active={props.value === "table"}
        onClick={() => props.onChange("table")}
        label="Table view"
      >
        <Rows3 size={14} strokeWidth={1.75} />
      </ToggleButton>
    </div>
  );
}

function ToggleButton(props: {
  active: boolean;
  onClick: () => void;
  label: string;
  children: ReactNode;
}): ReactNode {
  return (
    <button
      type="button"
      aria-pressed={props.active}
      aria-label={props.label}
      onClick={props.onClick}
      className={`inline-flex h-8 w-9 items-center justify-center transition-colors ${props.active ? "bg-canvas-soft-2 text-ink" : "bg-surface text-muted"}`}
    >
      {props.children}
    </button>
  );
}

function CardsView(props: { students: readonly StoredStudent[] }): ReactNode {
  return (
    <ul
      className="grid gap-3"
      style={{ gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))" }}
    >
      {props.students.map((s) => {
        const fullName = `${s.firstName} ${s.lastName}`;
        const metaItems: string[] = [
          s.grade !== null ? `Grade ${s.grade}` : "Grade —",
          ...(s.homeLanguage !== "English" ? [s.homeLanguage] : []),
        ];
        return (
          <li key={s.id} data-student-card={s.id}>
            <a
              href={`/students/${s.id}`}
              className="flex h-full flex-col gap-3 rounded-md border border-hairline bg-surface p-4 text-ink transition-colors hover:bg-canvas-soft"
            >
              <Avatar name={fullName} seed={s.id} size={40} />
              <div className="flex flex-col gap-1">
                <div className="text-body font-semibold leading-tight text-ink">
                  {fullName}
                </div>
                <MetaList items={metaItems} size="xs" />
                {s.fieCompletedOn !== null && (
                  <div className="text-micro text-muted">
                    FIE: {s.fieCompletedOn}
                  </div>
                )}
              </div>
            </a>
          </li>
        );
      })}
    </ul>
  );
}

function TableView(props: { students: readonly StoredStudent[] }): ReactNode {
  return (
    <div className="overflow-hidden rounded-md border border-hairline">
      <table
        className="w-full border-collapse text-body"
        data-students-table
      >
        <thead>
          <tr className="bg-canvas-soft text-left text-label uppercase tracking-eyebrow text-muted">
            <th className="px-4 py-2 font-semibold">Student</th>
            <th className="px-4 py-2 font-semibold">Grade</th>
            <th className="px-4 py-2 font-semibold">Home language</th>
            <th className="px-4 py-2 font-semibold">FIE completed</th>
          </tr>
        </thead>
        <tbody>
          {props.students.map((s) => {
            const fullName = `${s.firstName} ${s.lastName}`;
            const { bg, fg } = avatarColorFor(s.id);
            return (
              <tr
                key={s.id}
                data-student-row={s.id}
                className="border-t border-hairline transition-colors hover:bg-canvas-soft"
              >
                <td className="px-4 py-2.5">
                  <a
                    href={`/students/${s.id}`}
                    className="flex items-center gap-3 text-ink hover:underline"
                  >
                    <span
                      aria-hidden
                      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-label font-semibold"
                      style={{ background: bg, color: fg }}
                    >
                      {initialsOf(fullName)}
                    </span>
                    <span className="font-medium">{fullName}</span>
                  </a>
                </td>
                <td className="px-4 py-2.5 text-ink-soft">{s.grade ?? "—"}</td>
                <td className="px-4 py-2.5 text-ink-soft">{s.homeLanguage}</td>
                <td className="px-4 py-2.5 text-ink-soft">
                  {s.fieCompletedOn ?? "—"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
