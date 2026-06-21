# IEP Assessment

Per-session assessment-event capture for K–5 special-education teachers and related-service providers. v0 is the 4-tap "Lightweight" capture flow from [docs/deep-research/assessment/assessment-tools.md](../../docs/deep-research/assessment/assessment-tools.md): student → goal → prompt level → result → save. Eventually a mobile install; for now a Next.js app on the same conventions as the sibling apps in this monorepo.

## Why this exists

Schema-first, evidence-first, low-burden data capture. Every captured field is grounded in published guidance from Texas SPED Support, NCII, the IRIS Center, PBIS, ASHA, CMS, ECTA, and QIAT (the alignment table is in [.claude/plans/we-are-going-to-cheerful-island-agent-af9cd1b992baaaf0f.md](../../.claude/plans/we-are-going-to-cheerful-island-agent-af9cd1b992baaaf0f.md)). Texas first because most U.S. states follow Texas's lead on data-collection conventions.

## Stack

Same as [prototypes/iep-rights-graph/](../iep-rights-graph/) (so a future merge is a copy-paste): Next.js 16.2.6, React 19.2.4, TypeScript 5, Drizzle 0.45 + `postgres`, Tailwind v4 + shadcn, Zod 4, Vitest 4. The one divergence is the database image: this app uses `timescale/timescaledb-ha:pg17` instead of `pgvector/pgvector:pg17` so the `interactions` table can be a TimescaleDB hypertable on `captured_at`. The HA bundle is a superset of the pgvector image, so we keep the option of vectors here later without a swap.

## Run it locally

```bash
cp .env.example .env.local
npm install
npm run db:up        # starts iep-assessment-db on localhost:5434
npm run db:migrate   # runs the generated schema migration + 0001_timescale_setup.sql
npm run db:seed      # 1 tenant, 1 provider, 6 students, 12 goals across all 6 measurement modes
npm run dev          # http://localhost:3002
```

## Verifying the hypertable

```bash
psql postgres://postgres:postgres@localhost:5434/iep_assessment -c '\dx'
psql postgres://postgres:postgres@localhost:5434/iep_assessment \
  -c 'SELECT hypertable_name FROM timescaledb_information.hypertables;'
# Expected: timescaledb extension is listed; interactions appears as a hypertable.
```

## Layout for developers

The page at `/` is split: a fixed-width 390px left column for the capture flow (the eventual mobile UI) and a developer information panel on the right (live request preview, selected-goal context, recent-interactions tail). The dev panel is intentional — at this stage the UI is for developers as we shape the backend.

## Snapshot script

`node scripts/snapshot-capture.mjs [--label=run1] [--no-server]` drives the capture page through several states (initial, behavior-goal selected, prompt+result filled) at three viewports and writes PNGs + DOM probes to `.snapshots/<label>/`. Patterned on `prototypes/iep-resource-chat/scripts/snapshot-differentiate.mjs`. Use it to catch visual regressions and silent data-shape bugs (the truncated-domain bug from Stage 3 was discovered by this script).

## Migration → server restart

If you run `npm run db:migrate` while `npm run dev` is already running, **restart the dev server**. The `postgres` driver caches PostgreSQL type OIDs at first connection; new enum values added by a migration won't be parsed correctly by the running connection pool until restart. Symptom: enum values come back as single-element string arrays with the first character chopped off.
