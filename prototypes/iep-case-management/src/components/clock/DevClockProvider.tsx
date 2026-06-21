"use client";

import { useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";
import {
  readClockCookieFromDocument,
  writeClockCookieFromDocument,
} from "@/lib/clock/cookie";

interface DevClockContextValue {
  /** Effective "now" in ms. Null = use wall clock. */
  overrideMs: number | null;
  /** Set the override (ms epoch). Triggers a server refresh. */
  setOverride: (ms: number) => void;
  /** Clear the override; revert to wall clock. */
  clearOverride: () => void;
  /** Convenience: effective Date for client-side rendering. */
  now: () => Date;
}

const DevClockContext = createContext<DevClockContextValue | null>(null);

/**
 * Holds the dev clock override and exposes it to any client component that
 * wants to display a live "as-of" readout. Persists via the same cookie that
 * server-side `getNow()` reads, so a slider change updates both worlds on
 * the next router refresh.
 *
 * Mounted unconditionally so the API contract is the same in prod (the
 * override is just never set), but the only producer (TimeMachine) is
 * gated on NODE_ENV.
 */
export function DevClockProvider({
  children,
  initialOverrideMs,
}: {
  children: React.ReactNode;
  /** Server-resolved cookie value, so the first client render matches. */
  initialOverrideMs: number | null;
}) {
  const router = useRouter();
  const [overrideMs, setOverrideMs] = useState<number | null>(() => {
    // On first paint, prefer the server-provided value to avoid hydration
    // mismatch; after that, mirror the cookie for subsequent client renders.
    if (initialOverrideMs != null) return initialOverrideMs;
    if (typeof document === "undefined") return null;
    return readClockCookieFromDocument();
  });

  const setOverride = useCallback(
    (ms: number) => {
      setOverrideMs(ms);
      writeClockCookieFromDocument(ms);
      router.refresh();
    },
    [router],
  );

  const clearOverride = useCallback(() => {
    setOverrideMs(null);
    writeClockCookieFromDocument(null);
    router.refresh();
  }, [router]);

  const value = useMemo<DevClockContextValue>(
    () => ({
      overrideMs,
      setOverride,
      clearOverride,
      now: () => (overrideMs != null ? new Date(overrideMs) : new Date()),
    }),
    [overrideMs, setOverride, clearOverride],
  );

  return (
    <DevClockContext.Provider value={value}>
      {children}
    </DevClockContext.Provider>
  );
}

export function useDevClock(): DevClockContextValue {
  const ctx = useContext(DevClockContext);
  if (!ctx) {
    throw new Error("useDevClock must be used inside <DevClockProvider>");
  }
  return ctx;
}
