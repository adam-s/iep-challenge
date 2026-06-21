"use client";

import { useEffect, useRef } from "react";

// Subscribe to a RealtimeBus topic over Server-Sent Events. The whole client
// story is one thin hook (foundation-hardening §3): the stream carries an
// invalidation SIGNAL, not data — `onSignal` is typically
// `() => navigation.refresh()`, which re-runs the RSC selectors so the source
// of truth stays request/response.
//
// Opens an EventSource to /api/realtime?topic=<topic> and calls onSignal on
// every message. Reconnection/backoff is handled by EventSource itself. The
// connection is torn down on unmount or when `topic` changes.
export function useRealtime(topic: string, onSignal: () => void): void {
  // Hold the callback in a ref so a fresh closure each render (the common
  // `useRealtime(topic, () => navigation.refresh())` call) does NOT tear down
  // and reopen the EventSource. The connection's lifetime tracks `topic`.
  const onSignalRef = useRef(onSignal);
  onSignalRef.current = onSignal;

  useEffect(() => {
    if (typeof window === "undefined" || typeof EventSource === "undefined") {
      return;
    }
    const source = new EventSource(
      `/api/realtime?topic=${encodeURIComponent(topic)}`,
    );
    source.onmessage = () => onSignalRef.current();
    return () => source.close();
  }, [topic]);
}
