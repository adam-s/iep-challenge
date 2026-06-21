/**
 * @plugin/plugin-calendar — typed refs.
 *
 * The calendar plugin owns date-bound events across the plugin
 * ecosystem. Other plugins PUSH events here (meetings publishes
 * a meeting event when one is created; future evaluation plugin
 * publishes deadline events; future services plugin publishes
 * recurring sessions); the calendar plugin stores them, filters
 * by persona visibility, and renders them on /calendar.
 *
 * The API is intentionally symmetric to CRUD: publish (create),
 * update, delete, list. Source plugins manage their own events
 * — calendar is the medium, not the source of truth.
 *
 * Each event has a `sourcePlugin` field for accountability and
 * a `sourceId` for the source plugin's own identifier (typically
 * the underlying entity id, like a meeting id). The combination
 * `(sourcePlugin, sourceId)` is unique and acts as the upsert
 * key on `publishEvent` — re-publishing the same event id from
 * the same source plugin updates in place.
 */
import { createApiRef, createRouteRef } from "@plugin/core";

export type CalendarEventKind =
  | "meeting"
  | "notice-due"
  | "ack-due"
  | "annual-review"
  | "triennial-reeval"
  | "eval-deadline"
  | "manifestation-due"
  | "service-session"
  | "other";

export type CalendarEventTone =
  | "neutral"
  | "accent"
  | "warn"
  | "danger"
  | "success";

/**
 * The unified event shape every contributor produces.
 */
export interface CalendarEvent {
  /** Calendar-internal id. Conventionally
   *  `<sourcePlugin>:<sourceId>` so publishers can derive it
   *  deterministically. */
  readonly id: string;
  /** Which plugin published this event. Used for accountability
   *  + filtering by source. */
  readonly sourcePlugin: string;
  /** Source plugin's identifier for the underlying entity (e.g.
   *  the meeting id). */
  readonly sourceId: string;
  readonly kind: CalendarEventKind;
  readonly title: string;
  /** ISO timestamp the event starts. */
  readonly start: string;
  /** ISO timestamp the event ends. Null = point-in-time deadline /
   *  all-day. */
  readonly end: string | null;
  /**
   * Persona kinds that can see this event. Empty array = visible
   * to everyone with calendar access. Administrator + auditor
   * always see everything regardless of visibility.
   */
  readonly visibility: readonly string[];
  /** Person ids tied to the event (organizer + attendees). Used
   *  for "events on my calendar" filters when the persona view
   *  isn't enough. */
  readonly attendeePersonIds: readonly string[];
  readonly tone: CalendarEventTone;
  /** Route the event drills into when clicked. */
  readonly drillRoute: string;
  /** Optional subtitle shown under the title. */
  readonly subtitle?: string;
  /** Optional sort-tiebreaker hint. */
  readonly sortHint?: number;
}

/**
 * Input shape for publishEvent — drops the calendar-managed `id`
 * field (computed from sourcePlugin + sourceId) but is otherwise
 * the same as CalendarEvent. The calendar derives `id` so
 * publishers don't have to think about uniqueness across sources.
 */
export type PublishEventInput = Omit<CalendarEvent, "id">;

export interface ListEventsOptions {
  readonly personaId: string;
  readonly personaKind: string;
  /** ISO start (inclusive). */
  readonly from: string;
  /** ISO end (exclusive). */
  readonly to: string;
  /** Optional: only events from this source plugin. */
  readonly sourcePlugin?: string;
  /** Optional: only events with this attendee persona id. */
  readonly attendeePersonId?: string;
}

export interface CalendarApi {
  /**
   * Push (upsert) an event onto the calendar. Idempotent on
   * (sourcePlugin, sourceId) — re-publishing the same id from
   * the same source plugin replaces in place. Returns the
   * canonical event with the calendar-assigned id.
   */
  publishEvent(input: PublishEventInput): CalendarEvent;
  /**
   * Patch an event in place. Source plugin must match the
   * event's owner; cross-plugin update is rejected.
   */
  updateEvent(
    id: string,
    patch: Partial<Omit<PublishEventInput, "sourcePlugin" | "sourceId">>,
    fromSourcePlugin: string,
  ): CalendarEvent | undefined;
  /**
   * Remove an event. Source plugin must match.
   */
  deleteEvent(id: string, fromSourcePlugin: string): boolean;
  /**
   * Remove every event published by `sourcePlugin` matching the
   * given `sourceId`. Useful when a source entity is wiped (e.g.
   * meetings store reset on seed reload).
   */
  deleteEventsBySource(sourcePlugin: string, sourceIds: readonly string[]): number;
  /**
   * Wipe every event published by `sourcePlugin`. Used on seed
   * reset so a source plugin can republish from a clean slate.
   */
  resetSourcePlugin(sourcePlugin: string): number;
  /**
   * Query events visible to a persona in a date range. Optional
   * filters narrow further. Results are sorted by start time then
   * sortHint.
   */
  listEvents(opts: ListEventsOptions): readonly CalendarEvent[];
  /**
   * Convenience: derive the canonical event id from a
   * (sourcePlugin, sourceId) pair. Publishers can use this to
   * compose drill routes that reference the calendar event id
   * without first calling publishEvent.
   */
  eventIdFor(sourcePlugin: string, sourceId: string): string;
}

export const calendarApiRef = createApiRef<CalendarApi>({
  id: "calendar",
});

export const calendarIndexRouteRef = createRouteRef({
  id: "calendar.index",
});
