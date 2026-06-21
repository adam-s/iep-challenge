# @iep/control-room

Multi-actor development harness for the IEP monorepo. One Playwright browser drives N personas in parallel; a dashboard renders each persona's view as a grid of cards; workflows are checked-in JSON; runs are deterministic, persisted, and forkable.

This README is the operating manual.

## Two processes

- **Orchestrator** — `pnpm --filter control-room orchestrate` on `:4445`. HTTP + SSE surface; serves run artifacts off disk, drives RunContexts, manages admin/case child processes.
- **Dashboard** — `pnpm --filter control-room dev` on `:4444`. Next.js app. Talks to the orchestrator over HTTP + EventSource.

They run side-by-side. Authoring chrome (Header / LeftNav / Scrubber / DetailPanel) only requires the dashboard; driving a run requires both.

## Prerequisites

- Docker Postgres running on `:5438` (`docker ps | grep iep-app-db`)
- `IEP_CONTROL_ROOM_DATABASE_URL` pointing at a dedicated DB (e.g. `postgres://postgres:postgres@localhost:5438/iep_control_room`)
- `IEP_PERSONA_SECRET` set, ≥32 chars (`openssl rand -hex 32`)
- Playwright browsers installed (`pnpm --filter control-room exec playwright install chromium`)

## Bring-up

```sh
# 1. Build fixtures into template DBs (one-time per schema change)
pnpm --filter control-room fixtures:build

# 2. Start orchestrator (terminal 1)
pnpm --filter control-room orchestrate

# 3. Start dashboard (terminal 2)
pnpm --filter control-room dev

# 4. Drive a workflow end-to-end from the CLI (terminal 3)
pnpm --filter control-room run-workflow evaluation-pipeline
```

Open `http://localhost:4444`. Click a workflow → click a run → click `▶ go live` → drive transport buttons.

## Authoring a workflow

Workflows live in [`workflows/*.json`](./workflows/). Each is validated against `src/orchestrator/workflow-schema.ts` (Zod). Step kinds: `act` · `barrier` · `snapshot` · `navigate` · `wait` · `assert-only`.

See [`workflows/evaluation-pipeline.json`](./workflows/evaluation-pipeline.json) for a linear example, [`workflows/iep-team-consent.json`](./workflows/iep-team-consent.json) for a barrier-driven multi-signer flow.

Authoring conventions:

- `act.values` fills HTML form fields before clicking — keys are `name` attributes, values are scope-interpolated strings. Prefix a select value with `label:` to opt into selectOption-by-text.
- `expect` blocks attach to `act` and `assert-only` steps. Three matchers: `queue.contains`, `audit.contains`, `db.state`.
- `barrier.resolve` clauses are evaluated in declaration order. First match wins. `all` / `any` / `none` predicates over per-actor choices.
- The choice vector at run start is keyed `${stepId}:${actor}:${choiceId}`.

## Layout

```text
apps/control-room/
├── workflows/                          checked-in JSON
├── scripts/snapshot.mjs                dashboard self-snapshot (MBP 14")
└── src/
    ├── app/                            Next.js dashboard
    │   ├── page.tsx                    workflows index
    │   ├── workflows/[id]/             workflow detail + permutations
    │   ├── workflows/[id]/runs/[runId]/ main run-detail loop
    │   ├── fixtures/                   fixture catalog
    │   └── settings/                   env + orchestrator health
    ├── components/                     PersonaCard, RunTile, LiveBanner, …
    │   ├── shell/                      Shell, Header, LeftNav, Scrubber, DetailPanel
    │   └── layouts/                    LayoutGrid3x3, LayoutGrid4x5, LayoutSpeaker
    └── orchestrator/                   server side (separate process)
        ├── index.ts                    entry point on :4445
        ├── http.ts                     HTTP + SSE surface
        ├── engine.ts                   workflow interpreter
        ├── matchers.ts                 queue.contains, audit.contains, db.state
        ├── permutations.ts             choice-vector enumeration / sampling
        ├── run-context.ts              one run's lifecycle + event bus
        ├── run-registry.ts             in-memory map of live contexts
        ├── clock.ts                    per-step deterministic clock (producer)
        ├── fleet.ts                    N Playwright contexts, one per persona
        ├── snapshotter.ts              persona snapshot writer
        ├── derive.ts                   PersonaSnapshot.derived from DB + rights
        ├── render.ts                   PersonaSnapshot.rendered from Playwright
        ├── agreement.ts                derived ≡ rendered assertion
        ├── db.ts                       drop / create-from-template / pg_dump
        ├── fixtures.ts                 named-fixture catalog
        ├── process-manager.ts          admin + case as managed children
        └── cli/                        fixtures:build / fixtures:promote /
                                        run-workflow entry scripts
```

## Self-snapshot

`pnpm --filter control-room snapshot` captures the dashboard at MBP 14" viewport across the index, workflow detail, permutations, and every layout × panel-state combination of the run detail page. Output: `.snapshots/control-room/dashboard/<label>/`. Use it to iterate on chrome visually.

## Where the lift loop lives

The architecture in `temp/` describes the harness as the project's main development driver — "when a workflow exposes a gap in `apps/` or `packages/`, we fix the gap in cycle." The current harness drives navigation + form-fill acts; barrier + wait + assert-only step kinds are implemented engine-side; the lift cycle that wires Phase B (LEA-rep persona, IEP state machine, signer barrier UI, parent consent surface) is the next major effort.
