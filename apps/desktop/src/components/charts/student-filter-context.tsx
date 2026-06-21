"use client";

import {
  createContext,
  useContext,
  useMemo,
  useReducer,
  type ReactNode,
} from "react";

/**
 * Shared filter state across charts on a single student / goal page.
 * Hex/Observable-style cross-filter: filter bar writes, every chart
 * reads + reacts. No new state library — React context + useReducer.
 */

export type FilterState = {
  startDate: string | null; // YYYY-MM-DD inclusive
  endDate: string | null;   // YYYY-MM-DD inclusive
  phaseId: string | null;   // null = all phases
};

type Action =
  | { type: "set-range"; startDate: string | null; endDate: string | null }
  | { type: "set-phase"; phaseId: string | null }
  | { type: "reset" };

function reducer(s: FilterState, a: Action): FilterState {
  switch (a.type) {
    case "set-range":
      return { ...s, startDate: a.startDate, endDate: a.endDate };
    case "set-phase":
      return { ...s, phaseId: a.phaseId };
    case "reset":
      return { startDate: null, endDate: null, phaseId: null };
  }
}

const initialState: FilterState = {
  startDate: null,
  endDate: null,
  phaseId: null,
};

const Ctx = createContext<{
  state: FilterState;
  dispatch: React.Dispatch<Action>;
} | null>(null);

export function StudentFilterProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const value = useMemo(() => ({ state, dispatch }), [state]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/**
 * Returns the cross-filter state + dispatcher when the chart lives
 * inside a `StudentFilterProvider` (student / goal detail pages); when
 * the chart lives outside any provider (e.g. /print/* reports, embeds)
 * returns the default no-op state so the chart still renders.
 */
export function useStudentFilter() {
  const v = useContext(Ctx);
  return v ?? { state: initialState, dispatch: noopDispatch };
}

const noopDispatch: React.Dispatch<Action> = () => {};

/**
 * Returns the subset of `items` whose `capturedAt` falls inside the
 * current filter window. Phase filtering is delegated to callers
 * (needs phase boundary lookup), but date filtering is universal here.
 */
export function applyDateFilter<T extends { capturedAt: number }>(
  items: T[],
  f: FilterState,
): T[] {
  if (!f.startDate && !f.endDate) return items;
  const start = f.startDate ? Date.parse(f.startDate + "T00:00:00") : -Infinity;
  const end = f.endDate ? Date.parse(f.endDate + "T23:59:59.999") : Infinity;
  return items.filter((r) => r.capturedAt >= start && r.capturedAt <= end);
}
