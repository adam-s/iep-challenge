"use client";

/**
 * useRealtimeEvents — client-side subscription to the host's
 * Server-Sent Events bridge (apps/host/app/api/realtime).
 *
 * Iter 30 (VC-polish track). Opens an EventSource on mount, hands
 * each incoming message to the callback. Callers typically use
 * this to trigger a `router.refresh()` when relevant events
 * arrive — same data, but the surface for "the parent" updates
 * within the same second the case manager clicks "Send notice"
 * in another tab.
 *
 * Filter logic lives in the callback — keeps the hook simple.
 * Future iter could add a topic-pattern filter at the SSE layer
 * for bandwidth.
 */
import { useEffect } from "react";

export interface RealtimeMessage {
  readonly topic: string;
  readonly pluginId: string;
  readonly payload: unknown;
  readonly at: string;
}

export function useRealtimeEvents(
  onMessage: (msg: RealtimeMessage) => void,
): void {
  useEffect(() => {
    if (typeof window === "undefined") return;
    const source = new EventSource("/api/realtime");
    const handleMessage = (e: MessageEvent): void => {
      try {
        const data = JSON.parse(e.data) as RealtimeMessage;
        onMessage(data);
      } catch {
        // ignore malformed
      }
    };
    source.addEventListener("message", handleMessage as EventListener);
    return () => {
      source.removeEventListener("message", handleMessage as EventListener);
      source.close();
    };
  }, [onMessage]);
}

/**
 * Convenience wrapper: refresh the current Next route whenever ANY
 * topic in the predicate set fires. Used by surfaces that just need
 * to re-render server state when something upstream changed.
 */
export function useRealtimeRefresh(
  router: { refresh: () => void },
  topicPredicate: (topic: string) => boolean,
): void {
  useRealtimeEvents((msg) => {
    if (topicPredicate(msg.topic)) {
      router.refresh();
    }
  });
}
