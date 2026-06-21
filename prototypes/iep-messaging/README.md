# iep-messaging

Prototype of a GitHub-Notifications-shaped messaging + event-stream surface for the IEP case-management ecosystem. Sibling to [iep-rights-graph](../iep-rights-graph), [iep-ard-lifecycle](../iep-ard-lifecycle), and [iep-case-management](../iep-case-management).

Design plan: `~/.claude/plans/precious-forging-ladybug.md` (in the local plan store).

## Two domains, one surface

- **Messaging** — threads + turns. Read existing `communication_threads` + `messages` (currently mocked via fixtures; DB wiring is phase B).
- **Event stream** — append-only `domain_events`. State-mutating sibling apps emit events here; this app reads.

Both interleave in the home feed at `/`. Each row is tagged with its source domain.

## Phase A — what's shipped now

- Scaffolded Next.js 16 app with Tailwind v4.
- Home page at `/` renders the four sections from the design plan: `Upcoming · this week`, `Action Needed` (with five buckets), `Recent activity`, and `Active conversations`.
- All data is mocked in `src/lib/feed/fixtures.ts`. No DB calls yet.

```sh
npm install
npm run dev
# open http://localhost:3000
```

## Phase B — deferred

- `domain_events` table + append-only writer.
- Real query path against per-app Postgres (mirrors sibling apps: own DB, own schema copy).
- `feed_impression` audit-log writes on every render.
- Thread detail route with inline event interleaving.
- Snapshot script under `scripts/snapshot-home-feed.mjs`.
- Family-side surface (deferred indefinitely — paradigm is OneMedical-shape, not feed-shape).

## Legal posture

Every message in this system is presumed to be a FERPA education record (Nevada Sup. Ct. 2025 "maintained" standard). See the plan doc for the full obligation register; consequences for this app:

- No destructive delete — tombstone only.
- Every render of a row counts as a §99.32(d) school-officials-with-LEI access, and the audit hook (phase B) records it.
- Every `family_visible` thread where parent native language ≠ English carries a translation-pending stamp.
- Audience pill on every row is load-bearing, not decorative.
