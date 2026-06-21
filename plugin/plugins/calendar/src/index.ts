/**
 * @plugin/plugin-calendar — push-API calendar.
 *
 * Owns an in-memory event store keyed by calendar event id
 * (`<sourcePlugin>:<sourceId>`). Other plugins publish events
 * via `calendarApi.publishEvent(...)`; the calendar plugin
 * stores, filters, and renders them on /calendar.
 *
 * No DB table yet — the store rebuilds each time a source
 * plugin republishes during seed. Persistence is a future
 * tranche; the API contract won't change when it lands.
 */
import { definePlugin } from "@plugin/core";
import { NavItemBlueprint } from "@plugin/ui";
import { hmrSingleton } from "@plugin/runtime";
import { Calendar as CalendarIcon } from "lucide-react";
import {
  calendarApiRef,
  calendarIndexRouteRef,
  type CalendarApi,
  type CalendarEvent,
  type ListEventsOptions,
  type PublishEventInput,
} from "./apiRefs.js";
import { calendarPageExtensions } from "./pages.js";

export {
  calendarApiRef,
  calendarIndexRouteRef,
};
export type {
  CalendarApi,
  CalendarEvent,
  CalendarEventKind,
  CalendarEventTone,
  ListEventsOptions,
  PublishEventInput,
} from "./apiRefs.js";

interface CalendarStore {
  readonly byId: Map<string, CalendarEvent>;
}

function freshStore(): CalendarStore {
  return { byId: new Map() };
}

// hmrSingleton survives Next dev HMR; without this the store
// resets on every workspace-package edit and republishes from
// meetings would be lost between requests.
const storeSingleton = hmrSingleton("plugin-calendar:store", freshStore);
const getStore = (): CalendarStore => storeSingleton.read();

function eventIdFor(sourcePlugin: string, sourceId: string): string {
  return `${sourcePlugin}:${sourceId}`;
}

function isUniversal(personaKind: string): boolean {
  return personaKind === "administrator" || personaKind === "auditor";
}

export default definePlugin({
  id: "calendar",
  version: "0.0.0",
  contributes: {
    apiRefs: [calendarApiRef],
    extensions: [
      ...calendarPageExtensions,
      NavItemBlueprint.create({
        name: "calendar",
        routeRef: calendarIndexRouteRef,
        label: "Calendar",
        section: "App",
        order: 35, // between Meetings (30) and My students (40)
        icon: CalendarIcon,
      }),
    ],
  },
  activate(ctx) {
    const store = getStore();

    const api: CalendarApi = {
      eventIdFor,
      publishEvent(input: PublishEventInput): CalendarEvent {
        const id = eventIdFor(input.sourcePlugin, input.sourceId);
        const event: CalendarEvent = { ...input, id };
        store.byId.set(id, event);
        return event;
      },
      updateEvent(id, patch, fromSourcePlugin) {
        const existing = store.byId.get(id);
        if (existing === undefined) return undefined;
        if (existing.sourcePlugin !== fromSourcePlugin) {
          throw new Error(
            `calendar.updateEvent: plugin "${fromSourcePlugin}" cannot update event owned by "${existing.sourcePlugin}"`,
          );
        }
        const next: CalendarEvent = { ...existing, ...patch };
        store.byId.set(id, next);
        return next;
      },
      deleteEvent(id, fromSourcePlugin) {
        const existing = store.byId.get(id);
        if (existing === undefined) return false;
        if (existing.sourcePlugin !== fromSourcePlugin) {
          throw new Error(
            `calendar.deleteEvent: plugin "${fromSourcePlugin}" cannot delete event owned by "${existing.sourcePlugin}"`,
          );
        }
        store.byId.delete(id);
        return true;
      },
      deleteEventsBySource(sourcePlugin, sourceIds) {
        let removed = 0;
        for (const sid of sourceIds) {
          if (store.byId.delete(eventIdFor(sourcePlugin, sid))) removed++;
        }
        return removed;
      },
      resetSourcePlugin(sourcePlugin) {
        let removed = 0;
        for (const [id, e] of store.byId.entries()) {
          if (e.sourcePlugin === sourcePlugin) {
            store.byId.delete(id);
            removed++;
          }
        }
        return removed;
      },
      listEvents(opts: ListEventsOptions): readonly CalendarEvent[] {
        const fromMs = Date.parse(opts.from);
        const toMs = Date.parse(opts.to);
        const out: CalendarEvent[] = [];
        for (const e of store.byId.values()) {
          // Date-range filter.
          const startMs = Date.parse(e.start);
          if (Number.isNaN(startMs)) continue;
          if (startMs < fromMs || startMs >= toMs) continue;
          // Source-plugin filter.
          if (
            opts.sourcePlugin !== undefined &&
            e.sourcePlugin !== opts.sourcePlugin
          ) {
            continue;
          }
          // Attendee filter.
          if (
            opts.attendeePersonId !== undefined &&
            !e.attendeePersonIds.includes(opts.attendeePersonId)
          ) {
            continue;
          }
          // Persona-visibility filter.
          if (!isUniversal(opts.personaKind)) {
            const visibleToPersona =
              e.visibility.length === 0 ||
              e.visibility.includes(opts.personaKind);
            const onMyCalendar = e.attendeePersonIds.includes(opts.personaId);
            // Show if visible to my persona kind OR I'm an attendee.
            if (!visibleToPersona && !onMyCalendar) continue;
          }
          out.push(e);
        }
        out.sort((a, b) => {
          const da = Date.parse(a.start);
          const db = Date.parse(b.start);
          if (da !== db) return da - db;
          return (a.sortHint ?? 0) - (b.sortHint ?? 0);
        });
        return out;
      },
    };

    ctx.api.register(calendarApiRef, api);
    ctx.logger.info("calendar: activated (in-memory event store)");
  },
});
