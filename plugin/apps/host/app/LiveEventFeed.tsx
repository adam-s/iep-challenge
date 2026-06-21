"use client";

/**
 * LiveEventFeed — rolling list of every meetings.event the SSE bus
 * pushed since the page loaded.
 *
 * Iter 43 (polish list §G4). Mounted on /workflows so a viewer can
 * see the bus working without needing two browser windows side-by-
 * side. Open /workflows in one tab, click around in another tab
 * (any action — send notice, grant consent, sign), watch this feed
 * fill in real time.
 *
 * Pure receiver — same SSE channel that RealtimeRefresh + RealtimeToast
 * subscribe to. Caps at 20 entries (oldest drops) so a long demo
 * session doesn't grow without bound.
 */
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Radio } from "lucide-react";
import { useRealtimeEvents, type RealtimeMessage } from "@plugin/ui";

interface FeedEntry {
  readonly id: string;
  readonly topic: string;
  readonly eventType: string;
  readonly actor: string;
  readonly at: string;
  readonly meetingId: string | undefined;
}

function entryFromMessage(msg: RealtimeMessage): FeedEntry | null {
  if (msg.topic !== "meetings.event") return null;
  const payload = msg.payload as {
    eventType?: string;
    actor?: string;
    meetingId?: string;
  };
  if (typeof payload.eventType !== "string") return null;
  return {
    id: `${payload.eventType}-${msg.at}-${Math.random().toString(36).slice(2, 8)}`,
    topic: msg.topic,
    eventType: payload.eventType,
    actor: payload.actor ?? "system",
    at: msg.at,
    meetingId: typeof payload.meetingId === "string" ? payload.meetingId : undefined,
  };
}

const MAX_ENTRIES = 20;

export function LiveEventFeed(): ReactNode {
  const [entries, setEntries] = useState<readonly FeedEntry[]>([]);
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  const handler = useCallback((msg: RealtimeMessage): void => {
    const entry = entryFromMessage(msg);
    if (entry === null) return;
    setEntries((prev) => {
      const next = [entry, ...prev];
      return next.length > MAX_ENTRIES ? next.slice(0, MAX_ENTRIES) : next;
    });
  }, []);
  useRealtimeEvents(handler);

  // Avoid SSR-mismatch flash.
  if (!mounted) return null;

  return (
    <section
      data-live-event-feed
      className="flex flex-col gap-3 rounded-lg border p-5"
      style={{
        background: "var(--ui-surface)",
        borderColor: "var(--ui-hairline)",
      }}
    >
      <div className="flex items-center gap-2">
        <span
          aria-hidden
          className="inline-flex h-6 w-6 items-center justify-center rounded-full"
          style={{
            background: entries.length > 0 ? "var(--ui-accent-soft)" : "var(--ui-canvas-soft)",
            color: entries.length > 0 ? "var(--ui-accent)" : "var(--ui-muted)",
          }}
        >
          <Radio size={12} strokeWidth={2.5} />
        </span>
        <h2
          className="text-xs font-semibold uppercase tracking-eyebrow text-muted"
          
        >
          Live event feed
        </h2>
        <span
          className="ml-auto font-mono text-label text-subtle"
          
        >
          {entries.length === 0
            ? "waiting…"
            : `${String(entries.length)} event${entries.length === 1 ? "" : "s"}`}
        </span>
      </div>
      {entries.length === 0 ? (
        <p
          className="text-xs text-subtle"
          
        >
          Open another tab + click any action (send notice, grant
          consent, sign…). The bus pushes the event here within one
          RTT.
        </p>
      ) : (
        <ol className="flex flex-col gap-1.5">
          {entries.map((e) => (
            <li
              key={e.id}
              data-event-row
              className="flex items-center gap-2 text-meta"
            >
              <span
                className="font-mono text-data"
                
              >
                {e.eventType.replace(/^meeting\./, "")}
              </span>
              <span className="text-muted">
                · by {e.actor}
              </span>
              {e.meetingId !== undefined && (
                <span
                  className="font-mono text-label text-subtle"
                  
                >
                  · {e.meetingId.slice(5, 13)}
                </span>
              )}
              <time
                className="ml-auto font-mono text-label text-subtle"
                
                dateTime={e.at}
                title={new Date(e.at).toLocaleString()}
              >
                {new Date(e.at).toLocaleTimeString(undefined, {
                  hour: "2-digit",
                  minute: "2-digit",
                  second: "2-digit",
                })}
              </time>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
