import { hmrSingleton } from "@plugin/runtime";
import { buildJourneyFacts, type JourneyFact } from "./journey.js";
import {
  buildEventDetails,
  type EventDetail,
  type MeetingContext,
} from "./eventDetail.js";
import type { MeetingsApi, MeetingSummary } from "./apiRefs.js";
import type { MeetingsStore } from "./store.js";

/**
 * journeyCache — content-addressed memoization for a student's
 * journey facts AND per-event details.
 *
 * Iter 53 introduced the cache for JourneyFact (the timeline rows).
 * Iter 56 extends the cached value to also include the drawer's
 * per-event detail payload (people, decisions, paperwork, audit,
 * sub-timelines). Both share the same fingerprint — when ANY
 * journey-relevant column changes (meetings, participants, audit,
 * decisions, pwns, consents, safeguards, student.fieCompletedOn),
 * the fingerprint shifts and both facts + details are recomputed
 * together. They can't drift.
 *
 * Why not the framework CacheService: that one is async + meant
 * for the host's resolver layer. The journey cache is a hot read
 * inside a render — synchronous Map suffices, and the value is
 * small (~2-5 KB per student × N students ≤ a few MB).
 *
 * HMR safety: the Map is pinned on a hmrSingleton so dev-mode
 * edits to journey.ts (or this file) don't reset the cache and
 * stat the file handle — same pattern CLAUDE.md mandates for any
 * module-scope state that holds derived value or pooled resource.
 *
 * Eviction: LRU at 1024 entries. Entries are also implicitly
 * superseded by fingerprint changes, so a steady-state caseload
 * occupies ≤ N entries forever.
 */

interface CacheEntry {
  readonly facts: readonly JourneyFact[];
  readonly details: ReadonlyMap<string, EventDetail>;
  /** Access timestamp for LRU eviction. */
  touchedAt: number;
}

interface CacheState {
  readonly entries: Map<string, CacheEntry>;
  stats: { hits: number; misses: number; computes: number };
}

const MAX_ENTRIES = 1024;

const slot = hmrSingleton<CacheState>(
  "plugin-meetings.journey-cache",
  () => ({
    entries: new Map(),
    stats: { hits: 0, misses: 0, computes: 0 },
  }),
);

function evictIfFull(state: CacheState): void {
  if (state.entries.size < MAX_ENTRIES) return;
  let oldestKey: string | undefined;
  let oldestTouchedAt = Number.POSITIVE_INFINITY;
  for (const [k, v] of state.entries) {
    if (v.touchedAt < oldestTouchedAt) {
      oldestKey = k;
      oldestTouchedAt = v.touchedAt;
    }
  }
  if (oldestKey !== undefined) state.entries.delete(oldestKey);
}

export interface JourneyResult {
  readonly facts: readonly JourneyFact[];
  /** Per-event detail keyed by JourneyFact.id; absent when no
   *  extra context. */
  readonly details: ReadonlyMap<string, EventDetail>;
}

export interface JourneyCacheStores {
  readonly meetings: Pick<
    MeetingsStore,
    | "fingerprintForStudent"
    | "getStudent"
    | "listParticipants"
    | "listAudit"
    | "listDecisions"
    | "listPwns"
    | "listSafeguards"
    | "listConsents"
  >;
  /** Person lookup; iter 56 uses it for displayName resolution. */
  readonly resolvePerson?: (
    personaId: string,
  ) => { displayName: string; role: string | null } | undefined;
}

/**
 * Get-or-compute the journey for a student. Returns facts (rows) +
 * details (drawer payload). The MeetingsApi is the read seam for
 * meetings; the store is used for everything the api doesn't expose
 * (sub-tables, student record, fingerprint).
 */
export function getOrComputeJourney(
  studentId: string,
  api: Pick<MeetingsApi, "listForStudent" | "getMeeting">,
  stores: JourneyCacheStores,
): JourneyResult {
  const state = slot.read();
  const fingerprint = stores.meetings.fingerprintForStudent(studentId);
  const key = `${studentId}:${fingerprint}`;
  const hit = state.entries.get(key);
  if (hit !== undefined) {
    hit.touchedAt = Date.now();
    state.stats.hits++;
    return { facts: hit.facts, details: hit.details };
  }
  state.stats.misses++;
  state.stats.computes++;

  const meetingIds = api.listForStudent(studentId);
  const meetings: MeetingSummary[] = [];
  for (const mid of meetingIds) {
    const m = api.getMeeting(mid);
    if (m !== undefined) meetings.push(m);
  }
  const student = stores.meetings.getStudent(studentId);

  // Assemble per-meeting sub-table context for the detail builder.
  const contextByMeeting = new Map<string, MeetingContext>();
  for (const m of meetings) {
    contextByMeeting.set(m.id, {
      participants: stores.meetings.listParticipants(m.id),
      audit: stores.meetings.listAudit(m.id),
      decisions: stores.meetings.listDecisions(m.id),
      pwns: stores.meetings.listPwns(m.id),
      safeguards: stores.meetings.listSafeguards(m.id),
    });
  }
  const consents = stores.meetings.listConsents(studentId);

  const facts = buildJourneyFacts(meetings, student);
  const details = buildEventDetails(meetings, {
    resolvePerson: stores.resolvePerson ?? (() => undefined),
    contextByMeeting,
    consents,
  });

  evictIfFull(state);
  state.entries.set(key, {
    facts,
    details,
    touchedAt: Date.now(),
  });
  return { facts, details };
}

/**
 * Backwards-compatible facts-only accessor — kept so the existing
 * tests + call sites that only need facts don't have to thread the
 * stores param through.
 */
export function getOrComputeJourneyFacts(
  studentId: string,
  api: Pick<MeetingsApi, "listForStudent" | "getMeeting">,
  store: Pick<MeetingsStore, "fingerprintForStudent" | "getStudent">,
): readonly JourneyFact[] {
  return getOrComputeJourney(studentId, api, {
    meetings: {
      ...store,
      // Empty stubs for the sub-table sources — detail map will be
      // empty, but facts are unaffected.
      listParticipants: () => [],
      listAudit: () => [],
      listDecisions: () => [],
      listPwns: () => [],
      listSafeguards: () => [],
      listConsents: () => [],
    },
  }).facts;
}

/** Test/diagnostics: read current cache stats. */
export function journeyCacheStats(): Readonly<{
  hits: number;
  misses: number;
  computes: number;
  size: number;
}> {
  const state = slot.read();
  return {
    hits: state.stats.hits,
    misses: state.stats.misses,
    computes: state.stats.computes,
    size: state.entries.size,
  };
}

/** Test/diagnostics: drop every cached entry + reset stats. */
export function resetJourneyCache(): void {
  const state = slot.read();
  state.entries.clear();
  state.stats.hits = 0;
  state.stats.misses = 0;
  state.stats.computes = 0;
}
