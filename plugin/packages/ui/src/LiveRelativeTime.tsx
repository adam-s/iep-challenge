"use client";

/**
 * LiveRelativeTime — re-rendering wrapper around RelativeTime.
 *
 * Iter 45 (polish list). The plain <RelativeTime /> renders
 * "just now" at SSR time + never updates. In a live demo, a
 * decision recorded 5 seconds ago should visibly tick to
 * "1m ago", then "2m ago" etc. — proves the surface is alive.
 *
 * This wrapper sets up a 30s interval that bumps a React state
 * counter, forcing a re-render. Each render recomputes the
 * relative time against the current Date.now(). 30s cadence is
 * the sweet spot — fine-grained enough that the minute-boundary
 * tick is visible during a 2-minute demo, infrequent enough that
 * 100 instances on a page don't melt the browser.
 *
 * Use this in surfaces where time-since-action is a live signal
 * (decision feed, event log). For static contexts (audit
 * timestamps, FIE completion dates) keep the cheaper server-only
 * <RelativeTime />.
 */
import { useEffect, useState, type ReactNode } from "react";
import { RelativeTime, type RelativeTimeProps } from "./RelativeTime.js";

const TICK_MS = 30_000;

export function LiveRelativeTime(props: RelativeTimeProps): ReactNode {
  // Tick counter increments every TICK_MS to force re-render.
  // We don't pass `now` explicitly; RelativeTime defaults to
  // Date.now() per call which is exactly what we want — and the
  // tick is just a state bump that triggers the re-render.
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick((n) => n + 1), TICK_MS);
    return () => clearInterval(id);
  }, []);
  return <RelativeTime {...props} />;
}
