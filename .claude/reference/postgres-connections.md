# Postgres connections — a recurring hang

This is a recurring failure mode in this repo's local dev loop. If
`pnpm -w test` (or a single `pnpm --filter @iep/data test`) **appears
to hang for tens of seconds with no test output**, the culprit is
almost certainly Postgres connection exhaustion, not the test itself.

## The shape of the bug

The data package has seven integration test files
(`packages/data/src/queries/*.integration.test.ts`). Each one opens
its own `postgres()` client at module-load time:

```ts
const { db, client } = createPostgresClient(DATABASE_URL);
```

`postgres-js` defaults to a pool of **10 connections per client**.

- Vitest runs the seven files in parallel inside the `@iep/data`
  project → up to **70 connections** from tests alone.
- The Next.js dev server (`apps/web`) holds its own long-lived pool
  of 10 → **+10 connections** while dev is running; the
  `apps/control-room` harness can add another 10 when its
  orchestrator is up.
- The local Postgres container's `max_connections` defaults to 100.

When tests + dev server run at the same time, the test phase stalls
on connection acquisition. Vitest prints no progress; the harness
looks hung. Eventually one side hits `FATAL: sorry, too many clients
already`, or the test pool times out, or you hit your wait window
first and bail.

The same shape applies to one-shot scripts (`db:seed:personas`,
`db:seed:discipline`, `db:seed:block8`) — each opens its own client
at the top of the file.

## The fix the repo applies

`createPostgresClient` in [packages/data/src/client.ts](../../packages/data/src/client.ts)
reads `NODE_ENV` and caps the pool to **2** under `NODE_ENV=test`.
Vitest sets `NODE_ENV=test` automatically. So:

- Production / dev: pool of 10 (unchanged).
- Tests: pool of 2 per file × 7 files = 14 from tests, leaving plenty
  of headroom for the dev server's 20.

Pass `max` explicitly to `createPostgresClient(url, { max: N })` if
you need a different cap for a specific script.

## When to stop the dev server anyway

Cap-to-2 keeps the test phase from stalling, but **integration tests
mutate real rows** (audit, role-assignment, rights, etc.). If a test
inserts a fixture row that the running dev server caches via React's
request memoization, you can see stale data in the browser until the
next request. For a clean inspection after a test run, restart the
dev server. The cap is only a defensive measure — it's not a license
to keep dev running through every test invocation forever.

## When `pnpm -w test` looks hung — checklist

1. Is the dev server running? (`ps -eo pid,etime,command | grep next-server`)
   - If yes, and the test stall persists past ~10s, that's the
     symptom. Kill the dev server and re-run.
2. Did someone open Drizzle Studio (`pnpm --filter @iep/data studio`)?
   It holds a connection of its own.
3. Are there orphaned `tsx` processes from a prior seed script?
   `ps -eo pid,etime,command | grep tsx` will surface them; kill any
   that don't match a current task.
4. Last resort — check Postgres directly:
   `psql -h localhost -p 5438 -U postgres -d iep_app -c "SELECT count(*) FROM pg_stat_activity"`.
   If this is near 100, something is leaking; kill the data-side
   processes and try again.

## Why this isn't tested directly

A test that intentionally exhausts the pool would itself be flaky
under the cap (it would have to defeat the cap, then restore it).
Better to (a) cap by default and (b) document the symptom so future
agents don't loop trying to "fix" tests that aren't actually broken.

## Symptom that masquerades as "one test got me hung"

The test reporter prints `Duration  1.24s` per file when tests
*succeed* — but during a stall, no per-file timing is printed at all.
You see the project header (`packages/data test$ vitest run`) and
then nothing for tens of seconds. If you see *that exact shape*, this
doc is what you want.
