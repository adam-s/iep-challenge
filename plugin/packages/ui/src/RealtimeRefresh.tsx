"use client";

/**
 * RealtimeRefresh — mountable client component that wires
 * useRealtimeRefresh to next/navigation's router.
 *
 * Iter 31 (multi-actor workflow track). Server-component pages
 * drop one of these into their JSX to opt the page into auto-
 * refresh whenever a matching realtime event fires. The page
 * passes a topic predicate (or a set of eventType strings) and
 * this component handles the EventSource subscription + refresh.
 *
 * Keeps the surface server-component-friendly — no need to convert
 * the page itself to a client component.
 */
import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { useRealtimeEvents, type RealtimeMessage } from "./useRealtimeEvents.js";

export interface RealtimeRefreshProps {
  /** Either a list of meetings event-type strings to listen for,
   *  or a custom predicate over (topic, eventType). When omitted,
   *  refreshes on every event (use sparingly). */
  readonly on?: readonly string[];
  /** Custom predicate; takes precedence over `on`. */
  readonly predicate?: (msg: RealtimeMessage) => boolean;
}

export function RealtimeRefresh(props: RealtimeRefreshProps): null {
  const router = useRouter();
  const handler = useCallback(
    (msg: RealtimeMessage): void => {
      let match = true;
      if (props.predicate !== undefined) {
        match = props.predicate(msg);
      } else if (props.on !== undefined) {
        // Look up eventType on the message payload.
        const payload = msg.payload as { eventType?: string } | undefined;
        const eventType = payload?.eventType;
        match =
          typeof eventType === "string" && props.on.includes(eventType);
      }
      if (match) router.refresh();
    },
    [router, props.on, props.predicate],
  );
  useRealtimeEvents(handler);
  return null;
}
