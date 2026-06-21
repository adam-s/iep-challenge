# IEP Rights Graph

Canonical IEP record + typed temporal rights-and-responsibilities graph, with a dashboard built around an [@xyflow/react](https://github.com/xyflow/xyflow) graph explorer, a teacher daily-brief workflow, and a write path that produces tamper-evident evidence of IEP implementation.

This app implements [docs/deep-research/designing-social-rights-graph-iep-platform.md](../../docs/deep-research/designing-social-rights-graph-iep-platform.md). It is intentionally isolated from [prototypes/iep-resource-chat/](../iep-resource-chat/) — its own database, its own dependencies — but the conventions, theming, and Drizzle/postgres setup match for a future merge.

## Federal-law ground truth

Every state-changing surface maps to a specific federal anchor (verified May 2026):

- **34 CFR 300.323(d)** — teachers/providers responsible for implementation must be *informed of their specific responsibilities* and *the specific accommodations* in the IEP. v1's recipient resolver derives the set; v2 closes the loop with self-acknowledgment writes.
- **34 CFR 300.320(a)(3)** — IEP must include *how* progress will be measured and *when* periodic reports will be issued. v2 captures `goal_measurements` and produces a deterministic quarterly draft.
- **34 CFR 300.320(a)(7)** — projected frequency, location, duration of services. v2 logs `service_sessions` against this commitment.
- **FERPA 34 CFR 99.32** — recipient/disclosure record obligation. Every write commits an `audit_logs` row in the same transaction (no audit drift).
- **DOJ Title II 2024 final rule (28 CFR Part 35)** — WCAG 2.1 AA is the legal floor for school-district web/mobile + their contractors. Compliance dates fall in our planning window (large districts April 2026, small districts April 2027). v2 targets WCAG 2.2 AA on every new page (strictly satisfies 2.1 AA; now [ISO/IEC 40500:2025](https://www.clym.io/blog/wcag-2-2-iso-procurement)).

## What's in v1 — read-only foundation

- **Full schema** split by domain — identity, roster, IEP plan content, operations, communications/consent, typed graph projection, retrieval, audit. Every table exists; v2 brings several to life.
- **`graph_edges` projection** populated from the canonical relational rows: `HAS_ROLE`, `TEACHES`, `ENROLLED_IN`, `GUARDIAN_OF`, `CASE_MANAGES`, `PROVIDES_SERVICE_TO`, `HAS_ACTIVE_IEP`, `CONTAINS`, `RESPONSIBLE_FOR`, `MUST_BE_INFORMED_OF`, `MEMBER_OF`.
- **Persona switcher** — "acting as" header dropdown filtering visibility through [src/lib/rights/derive.ts](src/lib/rights/derive.ts) (pure, vitest-tested).
- **Pages**: `/` overview, `/graph` (xyflow explorer with URL-state filters + "as of" date), `/students`, `/students/[id]` (parent-stripped view when guardian persona is active), `/people`, `/people/[id]`, `/ieps`, `/ieps/[id]`, `/compliance`, `/ieps/[id]/notify` (recipient resolver with `<JustificationTrail />` edge chains).

## What's in v2 — teacher daily brief + write path

- **`/today`** — server-rendered teacher daily brief. Loads the persona's lessons today (from the new [lessons + lesson_demands](src/db/schema/lessons.ts) tables) and per enrolled student renders supports matched to the lesson's demand tags via the deterministic [matchSupportsForLesson()](src/lib/match/lesson-supports.ts). Each support has a one-tap delivery widget; each goal has a quick-capture rubric card.
- **Five write API endpoints** — sessions, measurements, support-deliveries, notice acknowledgment, progress reports. Each one is wrapped in [withWriteRoute](src/lib/api/with-write-route.ts) so the parse + persona/tenant/edges + `canPerform` + transaction + audit ceremony is centralized; data write and audit row commit atomically.
- **`canPerform()` capability layer** ([src/lib/rights/can-perform.ts](src/lib/rights/can-perform.ts)) — typed RBAC + ABAC + ReBAC. Each `ActionKind` (e.g. `session.create`, `notice.acknowledge`, `progress_report.approve`) checks role + relationship-edge + temporal validity. Failures emit a `*.denied` audit row outside the transaction so denial attempts are observable.
- **Progress-report XState lifecycle** ([src/lib/machines/progress-report.ts](src/lib/machines/progress-report.ts)) — `absent → draft → in_review → approved` with a `request_changes` loop. The machine is the single source of truth: state is derived by replaying `domain_events` through the same actor users drive interactively. Reachability invariants are enforced at compile time (target nodes typed) and at runtime (illegal transitions are no-ops).
- **Persona/cache discipline** — `revalidatePath("/", "layout")` on persona swap; `queryClient.clear()` wipes client cache; TanStack Query keys include `personaKey` for defense-in-depth.

## What's in TanStack

- **TanStack Query + Devtools** — every client island for fetching/mutations.
- **TanStack Table** — sortable, filterable lists in `/students`, `/people`, `/ieps`, `/compliance`.
- **TanStack Form** — installed; v2 ships no real forms, but the import is in place for v3 evidence/consent capture.

## Deliberately not yet built

- **No real auth, no Postgres RLS.** Persona is a cookie. Required before any pilot.
- **No family portal hardening.** Multilingual per ED LEP guidance, FERPA records-inspection request flow, downloadable records package, full WCAG 2.2 AA audit of read surfaces — its own track in v3.
- **No consent / Prior Written Notice flows** (IDEA 300.300, 300.503). Heaviest legal-write surfaces; v3 with their own XState machines.
- **No vector retrieval.** `search_chunks` declares the column; embeddings unpopulated.
- **No Ed-Fi / OneRoster / SIS adapters.** Synthetic seed only.
- **No mobile / offline / i18n.**
- **No CI a11y suite.** Manual a11y verification only; Playwright + axe deferred.

See [.claude/plans/we-are-going-to-vast-kazoo.md](../../.claude/plans/we-are-going-to-vast-kazoo.md) for the full v1 + v2 plan.

## Getting started

```bash
# from this directory:

# 1. Postgres + pgvector via docker compose (port 5433 to avoid colliding with iep-resource-chat).
npm run db:up

# 2. Configure the connection string.
cp .env.example .env.local

# 3. Apply migrations + seed the synthetic district (1 tenant, 2 schools, 12 students, 6 IEPs, 20 lessons, ~163 graph edges).
npm run db:migrate
npm run db:seed

# 4. Dev.
npm run dev
```

Switch personas via the header dropdown to see the rights model:

| Persona | What `/today` and `/students` show |
| --- | --- |
| **Dr. Singh** (administrator) | Everything in the tenant. |
| **Mr. Patel** (case manager) | His caseload's day; can approve progress reports for his students. |
| **Ms. Lee** (teacher) | Her sections' lessons + enrolled students with matched supports. |
| **Ms. Rivera** (specialist) | Her service caseload; can log service sessions for those students. |
| **Parent A** (guardian) | Only their child; redirected to a stripped student page; HTTP 403 on any write API. |

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Next dev server. |
| `npm run build` | Production build. |
| `npm run lint` | ESLint flat config. |
| `npm test` | Vitest run (matcher, rights derivation, capability layer, XState invariants — 57 tests). |
| `npm run db:up` | Bring up the Postgres + pgvector container via `infra/docker-compose.yml`. |
| `npm run db:down` | Stop the container. |
| `npm run db:reset` | Tear down + recreate the volume + bring up fresh. |
| `npm run db:generate` | Drizzle: regenerate SQL migration from schema changes. |
| `npm run db:migrate` | Drizzle: apply pending migrations. |
| `npm run db:seed` | Run [src/db/seed.ts](src/db/seed.ts). |
| `npm run forensic:replay` | Replay every IEP version's `domain_events` through the XState machine; flag any `ignored` events as audit anomalies. |

## Code map

```
src/
├── app/
│   ├── api/                            # write endpoints, all using withWriteRoute()
│   │   ├── sessions/                   # POST — log a service session
│   │   ├── measurements/               # POST — capture a goal measurement
│   │   ├── support-deliveries/         # POST — record a support outcome on a lesson
│   │   ├── notices/[id]/               # PATCH — self-acknowledge an implementation_notice
│   │   ├── progress-reports/           # POST — drive the XState lifecycle (create_draft / submit / approve / request_changes)
│   │   ├── persona/                    # POST/DELETE the cookie persona
│   │   └── graph/                      # GET subgraph for the explorer
│   ├── today/                          # /today daily brief
│   ├── ieps/[id]/progress-report/      # XState-driven progress report panel
│   └── …                               # plus the v1 read pages
├── components/
│   ├── today/                          # DailyBriefBoard, SupportStateChip, MeasurementQuickCard
│   ├── progress-report/                # ProgressReportPanel
│   ├── shell/                          # AppSidebar, AppHeader, PersonaSwitcher
│   ├── graph/                          # GraphCanvas + xyflow EntityNode + GraphExplorer
│   ├── tables/                         # DataTable + StudentsTable / PeopleTable / IepsTable
│   ├── entity/                         # JustificationTrail, AcknowledgeNoticeButton
│   └── ui/                             # shadcn primitives (base-nova style)
├── db/
│   ├── schema/                         # Drizzle schema by domain (identity, iep, lessons, operations, communications, graph, retrieval, audit)
│   ├── queries/                        # today, subgraph, compliance, notify, progress, lists, edges (mapEdgeRow), tenant, persona
│   ├── client.ts                       # postgres + drizzle, globally cached
│   └── seed.ts                         # synthetic district + lessons + graph_edge backfill
├── lib/
│   ├── api/with-write-route.ts         # transactional parse → canPerform → write → audit wrapper
│   ├── audit.ts                        # tx-bound recordAudit() + recordDeniedAttempt()
│   ├── rights/
│   │   ├── derive.ts                   # pure visibility scoping (vitest-tested)
│   │   ├── can-perform.ts              # typed ActionKind + 4-gate capability check (vitest-tested)
│   │   └── persona.ts                  # cookie resolver
│   ├── machines/progress-report.ts     # XState lifecycle + replay (vitest-tested)
│   ├── match/lesson-supports.ts        # deterministic lesson-demand → support matcher (vitest-tested)
│   ├── debug.ts                        # DEBUG('location', 'message', () => ({ data }))
│   ├── query-client.ts                 # TanStack singleton
│   └── utils.ts                        # cn()
└── types/graph.ts                      # NodeKind, EdgePredicate, GraphNode, LayoutedGraphNode, GraphEdge, ActingPersona
```

## Test surface

`npm test` runs 57 vitest cases:

- **`lib/rights/derive.test.ts`** (10) — visibility scoping per persona kind: teacher/case_manager/specialist/guardian/admin.
- **`lib/match/lesson-supports.test.ts`** (13) — matcher per demand kind + invariants.
- **`lib/rights/can-perform.test.ts`** (24) — `(persona, action)` matrix including temporal validity edges.
- **`lib/machines/progress-report.test.ts`** (10) — XState reachability/terminality + audit-event replay.

## Reuse with iep-resource-chat

These files are byte-for-byte copies — when we merge later, keep one source of truth:

- [src/lib/debug.ts](src/lib/debug.ts) ≡ [iep-resource-chat/src/lib/debug.ts](../iep-resource-chat/src/lib/debug.ts)
- [src/lib/utils.ts](src/lib/utils.ts) ≡ [iep-resource-chat/src/lib/utils.ts](../iep-resource-chat/src/lib/utils.ts)
- [src/app/globals.css](src/app/globals.css) — same oklch tokens (the only diff is iep-resource-chat additionally imports `tw-shimmer` for chat-only animation)
