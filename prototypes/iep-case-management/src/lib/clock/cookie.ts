/**
 * Browser-side helpers for the dev clock cookie. Split out from `now.ts` so
 * client components don't pull `next/headers` into their bundle.
 */

export const CLOCK_COOKIE = "iep_rg_clock";

export function readClockCookieFromDocument(): number | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(
    new RegExp(`(?:^|; )${CLOCK_COOKIE}=([^;]+)`),
  );
  if (!match) return null;
  const ms = Number.parseInt(decodeURIComponent(match[1]), 10);
  return Number.isFinite(ms) ? ms : null;
}

export function writeClockCookieFromDocument(ms: number | null): void {
  if (typeof document === "undefined") return;
  if (ms == null) {
    document.cookie = `${CLOCK_COOKIE}=; path=/; max-age=0; SameSite=Lax`;
    return;
  }
  const oneYear = 60 * 60 * 24 * 365;
  document.cookie = `${CLOCK_COOKIE}=${ms}; path=/; max-age=${oneYear}; SameSite=Lax`;
}
