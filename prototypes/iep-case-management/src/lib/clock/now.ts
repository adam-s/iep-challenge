/**
 * Global "now" override for development.
 *
 * Production code that needs a wall-clock timestamp for *reads* — "is this
 * IEP overdue?", "what's due today?", "which edges are temporally active?" —
 * must route through `getNow()` instead of calling `new Date()` directly. In
 * production `getNow()` is just `new Date()`. In development, it reads the
 * `iep_rg_clock` cookie set by the sidebar TimeMachine and returns that
 * instead, so a developer can scrub time without re-seeding the database.
 *
 * Writes (audit timestamps, captured-at, delivered-at, etc.) must KEEP using
 * `new Date()` — those represent real events and should never be back-dated
 * by a UI control.
 */

import "server-only";
import { cookies } from "next/headers";
import { CLOCK_COOKIE } from "./cookie";

export { CLOCK_COOKIE };

/**
 * Server-only. Returns the current effective "now" — the dev override if set,
 * otherwise wall-clock. Safe to call from any server component / route handler.
 */
export async function getNow(): Promise<Date> {
  if (process.env.NODE_ENV === "production") return new Date();
  const ms = await readClockOverrideMs();
  return ms != null ? new Date(ms) : new Date();
}

/**
 * Server-only. Returns the raw ms override, or null when no override is set
 * (or in production). Useful when you want to forward the override into a
 * client provider's initial state without an extra cookie round-trip.
 */
export async function readClockOverrideMs(): Promise<number | null> {
  if (process.env.NODE_ENV === "production") return null;
  try {
    const store = await cookies();
    const raw = store.get(CLOCK_COOKIE)?.value;
    if (!raw) return null;
    const ms = Number.parseInt(raw, 10);
    return Number.isFinite(ms) ? ms : null;
  } catch {
    // `cookies()` throws outside a request scope (e.g. during module-level
    // initialization or static generation). Fall back to no override.
    return null;
  }
}
