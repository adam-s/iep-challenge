# IEP Case Management

Texas SPED case management — caseload dashboard, deadline calendar, evidence capture, ARD prep. Forked from [prototypes/iep-rights-graph](../iep-rights-graph/) at the universal-substrate level (schema, persona/RBAC, audit, xstate + domain_events). The rights-graph xyflow explorer is pruned out — this app's headline is operational, not visual.

Scope spec: [temp/texas-funcational-product/case-management.md](../../temp/texas-funcational-product/case-management.md). Goal-authoring spec: [temp/texas-funcational-product/goal-building.md](../../temp/texas-funcational-product/goal-building.md).

Runs in isolation on its own Postgres + pgvector container (`iep-case-management-db`, host port 5435).

## Federal-law ground truth

Inherited from the parent app — every state-changing surface maps to a specific anchor:

- **34 CFR 300.323(d)** — teachers/providers responsible for implementation must be informed of their specific responsibilities and the specific accommodations.
- **34 CFR 300.320(a)(3)** — IEP must state how progress will be measured and when periodic reports will be issued.
- **34 CFR 300.320(a)(7)** — projected frequency, location, duration of services.
- **34 CFR 300.322** + **19 TAC §89.1050** — ARD notice and committee composition.
- **34 CFR 300.301 / 300.303** + **19 TAC §89.1011** — initial FIE 45-school-day clock, triennial reevaluation.
- **34 CFR 300.300 / 300.503** — consent and Prior Written Notice (deferred — own xstate machines).
- **FERPA 34 CFR 99.32** — disclosure-record obligation. Every write commits an `audit_logs` row in the same transaction.

## What's inherited

- **Full schema** split by domain — identity, roster, IEP plan content, operations, communications/consent, typed graph projection (ReBAC edges), retrieval, audit.
- **`graph_edges` projection** populated from canonical relational rows: `HAS_ROLE`, `TEACHES`, `ENROLLED_IN`, `GUARDIAN_OF`, `CASE_MANAGES`, `PROVIDES_SERVICE_TO`, `HAS_ACTIVE_IEP`, `CONTAINS`, `RESPONSIBLE_FOR`, `MUST_BE_INFORMED_OF`, `MEMBER_OF`. This drives persona-scoped visibility everywhere (C15 in the spec).
- **Persona switcher** + [src/lib/rights/derive.ts](src/lib/rights/derive.ts) pure visibility scoping.
- **`canPerform()` capability layer** ([src/lib/rights/can-perform.ts](src/lib/rights/can-perform.ts)) — typed RBAC + ABAC + ReBAC, with `*.denied` audit rows.
- **Write-route wrapper** ([src/lib/api/with-write-route.ts](src/lib/api/with-write-route.ts)) — parse + persona/tenant/edges + capability check + transactional write + audit, atomically.
- **Progress-report xstate machine** ([src/lib/machines/progress-report.ts](src/lib/machines/progress-report.ts)) + forensic replay ([scripts/forensic-replay.ts](scripts/forensic-replay.ts)) — `absent → draft → in_review → approved` with `request_changes` loop. The pattern is the template for the new lifecycle machines below.
- **Pages**: `/` caseload overview, `/today` daily brief, `/students`, `/students/[id]` (parent view when guardian persona), `/people`, `/ieps`, `/ieps/[id]`, `/compliance`, `/ieps/[id]/notify`, `/ieps/[id]/progress-report`.
- **Write API endpoints**: sessions, measurements, support-deliveries, notice acknowledgment, progress reports.

## What's pruned vs. iep-rights-graph

- `/graph` route + the `<GraphCanvas />` / `<GraphExplorer />` / `<EntityNode />` xyflow components.
- `@xyflow/react` and `@dagrejs/dagre` dependencies.
- `/api/graph` subgraph endpoint + `src/db/queries/subgraph.ts`.
- "Neighborhood" tab on student detail and the home-page "Graph stats" card.

## Prototype scope (Phases 1–5 shipped)

All 6 phases of the [implementation plan](../../docs/case-management-research/) landed:

- **Phase 1** — Fresh schema. 41 tables anchored to ADRs 0001–0008. `studentGuardians` dropped in favor of `IS_LEGAL_PARTY_FOR` graph edges with `party_type` qualifier. New tables: `prior_written_notices` (7-field §300.503(b)), `records_requests` (dual-deadline), `section_504_plans`, `evaluations`, `reed_records`, `district_instructional_calendars`, `discipline_incidents`, `manifestation_determinations`, `iaes_placements`, `restraint_incidents`.
- **Phase 2** — Foundations. 7-persona model (case_manager / special_ed_teacher / gen_ed_teacher / related_service_provider / administrator / evaluator / family). Legal-party module (`src/lib/legal-party/`) validates §300.519 surrogate appointments + §300.520 adult-student transitions. Eligibility-type routing (`src/lib/eligibility/`) chooses IEP vs §504 vs child-find workflow + §300.534 pre-eligibility protections.
- **Phase 3** — Machines + deadline calculator. `src/lib/deadlines/` per-obligation typed-unit calculator with district-instructional-calendar arithmetic (school-day rollover, weekend skip, FIIE absence extension, cumulative-removal counter). ARD lifecycle xstate machine (`src/lib/machines/ard-lifecycle.ts`) enforces OBL-037/038 signature + agreement gate + OBL-045 special-factors checklist. Discipline xstate machine (`src/lib/machines/discipline.ts`) tracks cumulative-day → manifestation → return / continued removal, plus IAES + stay-put + restraint sub-events.
- **Phase 4** — Workflows. `/api/pwn` (draft | deliver) with 7-field validator gate + Spanish-mandatory routing. `/api/consent` (record | revoke) with PWN→consent ordering enforcement and auto-cessation-of-services PWN on initial-services revocation. `/api/records-requests` (create | respond) with §300.613 dual-constraint deadline. `/api/section-504-plans` (create | finalize) eligibility-routed to §504-only students.
- **Phase 5** — Surfaces. `/family` (legal-party scoped student view of IEPs / PWNs / consents), `/admin` (district compliance dashboard, SPP/APR Indicator 4 inputs, eligibility split, service-fulfillment %), `/evaluations` (FIE + reeval queue grouped by state, REED reviews).
- **Post-prototype primary-source reconciliation (2026-05-11)** — 19 TAC §89 Subchapter AA primary text was retrieved (TEA-hosted 70-page PDF, April 2026 Update; see [docs/case-management-research/sources/texas-admin-code/](../../docs/case-management-research/sources/texas-admin-code/)). Six prototype fixes landed:
  - **FIIE absence extension formula**: §89.1011(d)(1) extends by the FULL absence count when absences ≥ 3 (was `absences − 3`); calculator updated; test added for 3-day trigger threshold.
  - **OBL-007 citation**: §89.1050(d) + §89.1075(h) (NOT §89.1045 — that section doesn't exist).
  - **OBL-019 citation**: §89.1055(p)(1) (NOT §89.1050).
  - **OBL-005 citation**: 34 CFR §300.303 only (no Texas-specific anchor; original §89.1085 reference governs TSBVI/TSD placement, not reevaluation).
  - **ARD recess danger/expulsion carve-out**: §89.1055(p)(1) excludes recess opportunity when the student presents campus danger OR has committed an expellable offense; ARD machine `recessAllowed` guard added; two new tests.
  - **Restraint two-event notification**: §89.1053(e)(2)–(3) requires verbal good-faith same-day AND written within one school day; discipline `restraintEvents` schema restructured to capture both plus the §89.1053(e)(5) 11-item documentation payload.

| Spec section | Status |
| --- | --- |
| C1 Caseload dashboard | shipped — `/` + `/admin` district roll-up |
| C2 Deadline calendar | shipped — `src/lib/deadlines/` calculator (12 timelines) |
| C3 Goal-linked evidence capture | shipped — `/today` measurement cards |
| C4 Service-minute logging | shipped — `/api/sessions` |
| C5 Accommodation-delivery log | shipped — `/api/support-deliveries` |
| C6 Progress visualization | shipped (trendlines via existing chart components) |
| C7 Progress reports | shipped — `/ieps/[id]/progress-report` + xstate machine |
| C8 PLAAFP autofill | deferred (needs production data) |
| C9 ARD prep packet | deferred (post-prototype) |
| C10 PWN + consent | **shipped** — modules + write routes + tests |
| C11 Communications log | substrate present; UI deferred |
| C12 Audit trail surface | audit_logs populated; viewer UI deferred |
| C13 ARD terminology | tenant-level switch deferred |
| C14 Section 504 support | **shipped** — table, workflow, eligibility routing |
| C15 Role-scoped access | shipped — 7-persona derive + canPerform |
| C16 Offline-first capture | deferred (service-worker layer) |

## To build (mapped to [goal-building.md](../../temp/texas-funcational-product/goal-building.md))

| Spec section | Status |
| --- | --- |
| R1 Four-component editor | not built |
| R2 Goal type selection | not built |
| R3 TEKS picker | not built — data sourcing job |
| R4 Measurement-method library | not built |
| R5 Prompt-level | not built |
| R6 Baseline anchored to PLAAFP | not built |
| R7 Vague-language linter | not built — pure rule-based |
| R8 Short-term objectives | not built |
| R9 Goal-template library | not built — curation job |
| R10 Versioning | partial — `iep_versions` exists; goal-level revisions TBD |
| R11 Goal ownership | partial — `ownerKind/ownerId` on `goals` |
| R12 Postsecondary transition | not built |
| R13 Per-goal reporting cadence | partial — column exists |
| R14 Authoring assist | deferred |

## Getting started

```bash
# from the monorepo root
docker compose -f infra/docker-compose.yml up -d iep-case-management-db

# from this directory
npm install
npm run db:reset        # drops + recreates the volume
npm run db:migrate      # applies the fresh schema (41 tables)
npm run db:seed         # populates synthetic fixtures
npm test                # vitest — 156 tests across rights, machines,
                        # workflows, calculator
npm run build           # production build — all 22 routes type-clean
npm run forensic:replay # replays every state machine's domain events;
                        # exits non-zero on drift
npm run dev             # open http://localhost:3000
```

## Walking the personas

1. Open the persona switcher in the header.
2. Each persona lands on its primary surface:
   - **case_manager / special_ed_teacher** → `/` caseload
   - **gen_ed_teacher** → `/today`
   - **related_service_provider** → `/today` (session capture)
   - **evaluator** → `/evaluations`
   - **administrator** → `/admin`
   - **family** → `/family`
3. Visibility is scoped via [src/lib/rights/derive.ts](src/lib/rights/derive.ts); admin sees everything in tenant, family sees only their linked students, etc.

## Scripts

- `npm run dev` — Next.js dev
- `npm run build` / `start` — production
- `npm test` — vitest
- `npm run db:up` / `db:down` / `db:reset` — Postgres lifecycle
- `npm run db:generate` / `db:migrate` / `db:seed` — Drizzle + seed
- `npm run forensic:replay` — replay `domain_events` through the xstate machine(s); exits non-zero on drift

## Database

- Host: `localhost:5435`
- Container: `iep-case-management-db`
- DB: `iep_case_management`
- Image: `pgvector/pgvector:pg17`

Volume: `waypoint_iep_case_management_data`. `npm run db:reset` nukes it.

## Stack

Next.js 16 (App Router), React 19, Drizzle + postgres-js, xstate v5, TanStack Query/Table/Form, shadcn + Tailwind v4, vitest.

## License

AGPL-3.0-only.
