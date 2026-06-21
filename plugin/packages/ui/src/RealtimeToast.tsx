"use client";

/**
 * RealtimeToast — visible proof the SSE bus is live.
 *
 * Iter 32 (polish list §A1). When a realtime event lands that
 * affects the current page, the silent router.refresh() in
 * <RealtimeRefresh /> happens IMMEDIATELY — so a viewer with one
 * window open never sees the handoff happen. This toast surfaces
 * the event INLINE: "Casey just sent the notice" appears in the
 * bottom-right for 4 seconds, then fades. The refresh happens
 * after the toast renders so the user sees the cause (toast) +
 * effect (updated page) in sequence.
 *
 * Bonus: in side-by-side demo mode, BOTH windows fire toasts —
 * giving an unmistakable visual signal of multi-actor coordination.
 *
 * Architecture: client-only, mounts in layout.tsx so it's
 * site-wide. Filters events by topic predicate just like
 * <RealtimeRefresh />.
 */
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Bell } from "lucide-react";
import {
  useRealtimeEvents,
  type RealtimeMessage,
} from "./useRealtimeEvents.js";

interface ToastItem {
  readonly id: string;
  readonly title: string;
  readonly body: string;
  readonly receivedAt: number;
}

/** Humanize a meetings.event eventType into a readable phrase. */
function humanizeEventType(eventType: string): string {
  const map: Readonly<Record<string, string>> = {
    "meeting.notice_sent": "sent a meeting notice",
    "meeting.notice_waived": "waived the 5-day notice",
    "meeting.convened": "convened the meeting",
    "meeting.consensus_reached": "reached consensus + auto-drafted a PWN",
    "meeting.scheduled": "picked a meeting time",
    "meeting.decision_recorded": "recorded a meeting decision",
    "meeting.pwn_sent": "sent a Prior Written Notice",
    "meeting.pwn_acknowledged": "acknowledged a PWN",
    "meeting.consent_started": "started a consent request",
    "meeting.consent_granted": "granted consent",
    "meeting.consent_denied": "denied consent",
    "meeting.consent_revoked": "revoked consent",
    "meeting.safeguards_presented": "presented procedural safeguards",
    "meeting.safeguards_acknowledged": "acknowledged the safeguards notice",
    "meeting.signature_recorded": "signed the agreement",
    "meeting.adjourned": "adjourned the meeting",
  };
  return map[eventType] ?? eventType.replace(/^meeting\./, "");
}

/** Map a realtime message to a toast item, or null to ignore. */
function toToast(msg: RealtimeMessage): ToastItem | null {
  // Only meetings events are user-visible today. Cross-plugin
  // bridge events (messages.* internal) are noisy; filter out.
  if (msg.topic !== "meetings.event") return null;
  const payload = msg.payload as {
    eventType?: string;
    actor?: string;
    meetingId?: string;
  };
  const eventType = payload.eventType;
  if (typeof eventType !== "string") return null;
  const actor = payload.actor ?? "Someone";
  const verb = humanizeEventType(eventType);
  return {
    id: `${eventType}-${msg.at}-${Math.random().toString(36).slice(2, 8)}`,
    title: `${actor} just ${verb}`,
    body:
      payload.meetingId !== undefined
        ? `Meeting ${payload.meetingId.slice(5, 13)}…`
        : "",
    receivedAt: Date.parse(msg.at) || Date.now(),
  };
}

const TOAST_LIFETIME_MS = 5000;
const MAX_TOASTS = 4;

export function RealtimeToast(): ReactNode {
  const [toasts, setToasts] = useState<readonly ToastItem[]>([]);

  const handler = useCallback((msg: RealtimeMessage): void => {
    const item = toToast(msg);
    if (item === null) return;
    setToasts((prev) => [...prev.slice(-(MAX_TOASTS - 1)), item]);
    // Auto-remove after lifetime
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== item.id));
    }, TOAST_LIFETIME_MS);
  }, []);

  useRealtimeEvents(handler);

  // Avoid SSR-mismatch flash; render nothing until mounted.
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted || toasts.length === 0) return null;

  return (
    <div
      data-realtime-toasts
      aria-live="polite"
      className="pointer-events-none fixed bottom-4 right-4 z-50 flex flex-col gap-2"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          data-realtime-toast
          className="pointer-events-auto flex max-w-sm items-start gap-3 rounded-lg p-3 shadow-lg"
          style={{
            background: "var(--ui-surface)",
            border: "1px solid var(--ui-accent-soft-border)",
            animation: "realtime-toast-in 200ms ease-out",
          }}
        >
          <span
            aria-hidden
            className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
            style={{
              background: "var(--ui-accent-soft)",
              color: "var(--ui-accent)",
            }}
          >
            <Bell size={14} strokeWidth={2} />
          </span>
          <div className="min-w-0 flex-1">
            <div
              className="text-sm font-medium leading-tight text-ink"
              
            >
              {t.title}
            </div>
            {t.body !== "" && (
              <div
                className="mt-0.5 text-label text-subtle"
                
              >
                {t.body}
              </div>
            )}
          </div>
        </div>
      ))}
      <style>{`
        @keyframes realtime-toast-in {
          from { opacity: 0; transform: translateX(20px); }
          to   { opacity: 1; transform: translateX(0); }
        }
      `}</style>
    </div>
  );
}
