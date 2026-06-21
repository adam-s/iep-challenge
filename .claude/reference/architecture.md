# Architecture — `apps/` monorepo

This file states what we do for the consolidated app in `apps/`. Tooling: **pnpm workspaces**. No Nx, no Turborepo, no Lerna.

The shipping surface is **one Next.js app at `apps/web`**, plus a development-only harness at `apps/control-room`. The earlier two-app split (`apps/admin` + `apps/case`) has been collapsed — every persona lives behind one shell, gated by `requirePersonaKind`. Existing prototypes in `prototypes/` stay isolated, stay on npm, do not participate in the workspace. They are a source of code to lift.

---

## Decisions

### Dependency injection

- Services are plain interfaces and plain classes (or factory functions).
- The composition root lives in `packages/services/src/composition.ts` and is reached from the app via `apps/web/src/lib/composition.ts` (a thin re-export). The root constructs the dependency graph and exports wired services.
- Server code imports from `getServices()` in `@iep/services`. Tests construct a parallel composition root with fakes by calling `buildServices({ databaseUrl })` with a stub URL.
- If the graph grows, split `composition.ts` by feature (`composition/auth.ts`, `composition/iep.ts`).

**Do not use:** decorators, `reflect-metadata`, DI containers (InversifyJS, TSyringe), NestJS, service locators, singletons-by-import.

### Data-access isolation

- All Drizzle/SQL code lives in `packages/data`. Nothing else imports `drizzle-orm`.
- `packages/data` exposes typed async functions (and small repository objects when state is needed).
- Domain types ≈ inferred persistence types. No DTO mapping layer by default.
- A specific subsystem may opt into ports + adapters when it has a concrete reason (rights graph is the likely candidate).

**Do not use:** hexagonal-by-default, repository classes per table, mapping layers between near-identical types, UI code importing `drizzle-orm`.

### App topology

One Next.js app:

- **`apps/web`** — every persona ships from this app. Persona-scoped shells under `case-manager/`, `teacher/`, `specialist/`, `admin/`, `parent/`, `audit/` route trees, each gated by `requirePersonaKind`. A stakeholder cannot navigate into another persona's shell. The admin (CRUD-over-entities) surfaces and the plan (case-management workflow) surfaces live side-by-side under the `admin/` and per-persona route trees respectively; they share chrome, auth, and composition.

A second workspace, **`apps/control-room`**, exists as a development-only harness — it spawns `apps/web` and drives it with Playwright; it is not shipped to users.

The app uses `packages/ui`, `packages/domain`, `packages/data`, `packages/auth`, `packages/services`.

**Do not use:** one app per stakeholder (parent/teacher/case-manager/evaluator each get their own Next.js app), microfrontends, module federation. The persona shells are route subtrees, not separate apps.

---

## Package layout

```text
apps/
  web/                     # the shipping app — per-persona route subtrees + admin surfaces
  control-room/            # dev-only harness: spawns apps/web + drives it with Playwright

packages/
  ui/                      # Radix Themes primitives + design tokens + visualization layer (subpath: @iep/ui/viz)
  domain/                  # xstate machines, rights graph, business types — framework-free
  data/                    # Drizzle schemas + typed query functions — only place importing drizzle-orm
  services/                # composition root + per-mutation contracts
  auth/                    # persona-token helpers (signed cookie issuance + verification)
```

### Boundaries

- **`ui`**: Radix Themes primitives (`@radix-ui/themes` `<Theme>` provider + thin adapters), design tokens in `src/styles/globals.css`, `cn` helper, typography primitives (Heading/Body/Caption/Eyebrow/TextLabel/Micro), and the `viz/` subpath (state-chart renderer for `@iep/domain/machines`). No app-specific composition. The full visual standard is in [`.claude/reference/visual-standard.md`](visual-standard.md).
- **`domain`**: xstate machines (currently the ARD lifecycle), rights graph (`canPerform`, `deriveVisibility`, `filterVisibleEdges`), business types, Zod schemas, pure functions. No React, no Next.js, no Drizzle imports.
- **`data`**: Drizzle schema, migrations under `drizzle/`, query functions per-aggregate (`packages/data/src/queries/*.ts`), seed under `src/seed/`. Imports `domain` for types. Does not import `ui`.
- **`auth`**: signed-cookie helpers (`packages/auth/src/persona-token.ts`) used by the app's persona resolver. Framework-agnostic; receives the cookie string, returns a parsed persona.

A package appears when there is a real second caller in a different package. No `packages/utils`, no `packages/types`-of-everything, no `packages/contracts` until a process boundary actually exists.

---

## Promotion rules

Default to colocation. Promote up only when there is a real second caller in a different package.

1. Inside the same file / module.
2. Up to the app's `lib/` or `domain/` folder.
3. Up to a `packages/*` package.

Promote on the third caller, not the second. When something is promoted, its old in-app location is deleted — no aliases, no re-exports.

**UI components are the exception** — see [Component reuse](#component-reuse-enforced--no-exceptions). For visual primitives and composites, the second caller triggers a shared component.

---

## Cross-cutting concerns

- **Logging**: `DEBUG()` (see [Debug and logging](../../CLAUDE.md)). HOFs like `withLogging(fn)` when a layer needs uniform instrumentation.
- **Validation**: Zod at every server action / route handler. Domain functions take parsed types and trust them.
- **Authorization**: rights graph in `domain/` is the source of truth. Server actions and route handlers call into it; UI uses the same checks where appropriate.
- **Transactions**: Drizzle's `db.transaction(async (tx) => { ... })` directly — no `withTx` wrapper today. Queries in `packages/data/src/queries/*.ts` accept a `Database` (which is satisfied by both the root client and a `PgTransaction`), so a server action can open `tx` once and pass it through composition into multiple queries atomically. Wrap in a helper if more than two callers repeat the same shape.
- **Audit emission**: every state mutation that affects a tracked aggregate should emit through `services.audit.emit(tx, { ... })` inside the same transaction as the data write. The audit row and the mutation succeed or roll back together.

Cross-cutting concerns are functions that wrap functions, not metadata that modifies classes.

---

## Testing

Three layers, no ceremony beyond what each layer needs.

### Unit (vitest)

- Every package and app has `vitest.config.ts` (node environment, `src/**/*.test.ts` glob) and a `test` script.
- `pnpm test` runs `vitest run` in every workspace.
- **Pure unit tests** are colocated next to the unit they exercise (`*.test.ts`). Domain machines (`packages/domain/src/machines/ard/*.test.ts`), rights derivation (`packages/domain/src/rights/*.test.ts`), and individual UI primitives all run without external dependencies.
- **Integration tests** live next to their query module with the `.integration.test.ts` suffix (`packages/data/src/queries/*.integration.test.ts`) and require the live Docker postgres — `pnpm db:up` first. They silently no-op if `DATABASE_URL` is unreachable, so a green run isn't proof; check the test count.
- **Boundary tests** (`packages/ui/src/boundary.test.ts`, `packages/data/src/boundary.test.ts`) are grep-based pattern enforcers, not unit tests. They guard the design-system + data-access boundary and run as part of the same `pnpm test`.
- **Composition tests** call `buildServices({ databaseUrl })` with a stub URL and assert the shape; the cached `getServices()` singleton is module-local and untouched by tests. Server-side composition modules that import `server-only` need `vi.mock("server-only", () => ({}))` at the top of their test file.
- **`DEBUG()`** has direct tests covering enable/disable, lazy factory invocation, file append, and factory-error capture. **`cn()`** has direct tests for merge/dedup/conditional inputs.

### E2E + visual snapshot (Playwright, one script per app)

- Every app has `scripts/snapshot.mjs` modeled after [prototypes/iep-ard-lifecycle/scripts/snapshot.mjs](../../prototypes/iep-ard-lifecycle/scripts/snapshot.mjs) — the canonical pattern. No `playwright.config.ts` ceremony.
- The script captures each route at desktop width as JPEG (fold + full page), asserts required text appears in the rendered HTML, captures console errors and `pageerror` events, and writes `summary.json`.
- Exits non-zero on any missing-required text or console error — doubles as the e2e smoke. CI calls `pnpm snapshot --label=ci-<sha>` after starting the apps.
- `pnpm snapshot` at the workspace root runs `snapshot` in every app via `pnpm -r --filter "./apps/*" snapshot`.
- Snapshot artifacts land in `apps/<name>/.snapshots/<label>/` and are gitignored.

### Diagnostic scripts

When debugging a regression that the standing tests don't catch, add a `scripts/<name>.mjs` in the affected app: take `--label`, write structured JSON under `.snapshots/<label>/`, print a one-line summary. Pattern is the same as the snapshot script. Useful for workflow drift, agent latency, framing breakage, and other "is the behavior still the behavior" checks. Per CLAUDE.md.

### What we don't do

- No `playwright.config.ts` ceremony. The `.mjs` scripts are simpler, faster, and easier to read than the Playwright test runner's config + spec convention for our needs.
- No snapshot diffing in CI (yet). Visual regressions surface through human review of the captured JPEGs; automated pixel-diff arrives only if a real regression slips through.
- No React component snapshot tests (e.g. `toMatchSnapshot`). The Playwright capture against a running app is the visual contract; component-level snapshots add noise.

---

## Visual layer

The full visual standard — type, color, depth, density, the wireframe smell test — lives in [`.claude/reference/visual-standard.md`](visual-standard.md). The garden-of-rooms composition language lives in [`.claude/reference/composition.md`](composition.md). This section states only the package-level facts:

- Apps are wrapped in `<Theme accentColor="indigo" grayColor="slate" radius="medium" scaling="100%">` from `@radix-ui/themes` in their root layout. The Theme config is fixed.
- `packages/ui` ships thin adapters over Themes primitives plus a small set of `@iep/ui`-native composites (`ShellPage`, `DisclosureCard`, `EmptyState`, `Stat`, row-family primitives). Apps import from `"@iep/ui"`.
- Tokens (colors, spacing, typography) live in `packages/ui/src/styles/globals.css` and are consumed via the named Tailwind v4 utilities the `@theme` block generates (e.g. `text-fg-default`, `bg-bg-surface-muted`, `border-border-hairline`).
- The visualization layer (state-chart renderer for xstate machines) lives at `packages/ui/src/viz/` and is reached via the `"@iep/ui/viz"` subpath. SVG-driven chart components legitimately need hex constants — they are the one workshop room the boundary inspector allows them in.
- Shadcn-style hand-rolled primitives are deprecated. Do not introduce new ones in `packages/ui`.

---

## Component reuse (enforced — no exceptions)

Visual and interaction consistency is non-negotiable. Five tables get one table component. Five row types get one row component with variants. Five empty states get one empty-state component. Five forms get one form chassis.

The UI promotion rule is **stricter** than the general promotion rule: **the second caller triggers a shared component**, not the third. Visual divergence between two similar surfaces is a bug, not a feature.

Before building any UI composite (table, list, row, card, form, dialog, empty state, header, filter bar, detail pane, etc.):

1. Search `packages/ui` and existing `apps/web` surfaces for anything that solves a similar problem.
2. If a match exists: use it.
3. If it nearly fits: extend it (add a prop, a slot, a variant, a discriminated-union case).
4. If extending would corrupt it: refactor the existing component until both use cases fit, **and rework existing callers to match.** This is not optional. The rework is the cost of admission for the new use case.

The first response to "this design needs a one-off pattern" is to change the design to reuse what exists, or change the shared component to cover the design — not to fork.

**Forbidden:**

- Two components that render the same visual primitive.
- "Just this once" inline styles or bespoke CSS that duplicates an existing component's behavior.
- Copying a component file and editing it instead of extending the original.
- New utility classes that override design tokens to make one surface match a one-off comp.
- Parallel implementations of the same pattern across apps, packages, or routes.

When you find pre-existing drift (the codebase already has three table styles), the fix is to converge them, not to add a fourth.

**Enforcement.** Two layers, run both before merging surfaces:

- [packages/ui/src/boundary.test.ts](../../packages/ui/src/boundary.test.ts) — deterministic grep (no arbitrary-value Tailwind in apps, no inline `style`, no bare `<button>`/`<input>`/`<table>`, no hardcoded color literals outside `packages/ui/src/styles/` and `packages/ui/src/viz/`, no stray app CSS).
- [design-consistency skill](../skills/design-consistency/SKILL.md) — judgment layer for what regex can't catch (primitive re-implementations, variant call-site spikes, proportional drift, twin courtyards, color-as-only-signal, cuts where thresholds belong).

---

## Prototype lift order

The eleven-block prototype-to-monorepo lift is **complete**. Eight Tier-A core-narrative blocks, three Tier-B compliance tracks (evaluations/REED, discipline/manifestation, transfer/transition/surrogate, supplements/§504), one Tier-C admin power-tools block (atlas/search/schools/ards/graph), and one Tier-D AI-stub block (grounded assistant + differentiation studio). The remaining unlifted surfaces are explicit deferrals: an evidence-chain block (measurements + service sessions + support deliveries) that needs schema work, and LLM-backed chat/differentiation runs that need a grounded retrieval pipeline before they're safe to ship.

The package-by-package lift order that got us here:

1. **`prototypes/iep-rights-graph`** → `packages/domain/rights/`. **Done.** `canPerform`, `deriveVisibility`, `filterVisibleEdges` and the `graph_edges` schema landed; persistence is `packages/data/src/queries/rights.ts`; the consolidated composition root in `@iep/services` wires `services.rights`.
2. **`prototypes/iep-ard-lifecycle`** → `packages/domain/machines/ard/` and `packages/ui/src/viz/`. **Done for the machine, state chart viz, and 12-scenario seed.** Surfaces: `apps/web/src/app/admin/machine` (bare chart) + `apps/web/src/app/admin/scenarios/*` (catalog + replay).
3. **`prototypes/iep-case-management`** → primary content for `apps/web`'s per-persona surfaces. Today's queue, student records, IEP detail, ARD prep + minutes + history, notices, consent, messaging, disclosures, evaluations, discipline, transfer + transition, surrogate, supplements all lifted. Visual + interaction patterns inform `packages/ui`.
4. **`prototypes/iep-assessment`** → goal builder + supports flow into `apps/web/src/app/case-manager/...`. Lifted.
5. **`prototypes/iep-resource-chat`** → `/case-manager/assistant` (curated catalog + keyword ranker) and `/case-manager/differentiate` (per-IEP-support deterministic templates). LLM backend stubbed pending a grounded retrieval pipeline.

Other prototypes (capture-mobile, messaging) lift on demand. `iep-messaging` is deprecated — its bucket vocabulary lifts into shell homes but the page itself doesn't.

When lifting more surfaces: bring the code, drop the per-prototype scaffolding (`package.json`, Tailwind/shadcn vendoring, debug module), reconnect to shared packages. [`.claude/reference/lift-loop.md`](lift-loop.md) has the canonical loop, including the legal-leakage rewrite checklist.

---

## Resolved questions (return here before relitigating)

### Why no `packages/contracts` on day one

Everything is in-process. Next.js server actions and route handlers call directly into `packages/domain` and `packages/data`; there is no separate service, no queue with stable payloads, no public API, no client/server wire whose shape isn't trivially Zod-checked at the handler. Zod schemas in `packages/domain` already cover "types at the boundary." Creating `packages/contracts` today would mean a package full of types with exactly one caller in the same process — a contract with itself. Create it the moment a real process boundary appears: a separate backend service or worker, a queue payload that needs a stable shape independent of in-process function signatures, a public API for mobile or partners, or a chat/agent surface whose server↔client shapes outgrow handler-level Zod.

### Why the rights graph starts pragmatic, not hexagonal

`packages/domain/rights/` holds pure logic over plain types. `packages/data/rights/` exposes typed async functions that load and persist the graph. The domain logic takes graph data as input and never calls the data layer — composition root wires them together. This is a port-and-adapter shape in spirit without the ceremony: domain is already pure, data is already the only thing that touches the store, and substitution costs nothing because nothing in domain knows how the data arrived. Migrate to explicit ports (extract a `RightsStore` interface in `packages/domain/rights/ports.ts`, implement it in `packages/data`) when one of these arrives: a second store appears (in-memory for scenario tests, or a different backend), test pain shows up because storage can't be substituted cleanly, or a new caller wants the rights logic without dragging in the Postgres dependency. The migration is mechanical and lossless because the domain was pure from the start.

### State machines: one interface, two backings

Every state machine in `packages/domain/` implements the `Machine<Snap, Event, Init>` interface defined at [`packages/domain/src/machine.ts`](../../packages/domain/src/machine.ts):

```ts
interface Machine<Snap, Event, Init = void> {
  readonly id: string;
  readonly label: string;
  readonly stateOrder: readonly string[];
  readonly stateLabel: Readonly<Record<string, string>>;
  init?(input: Init, deps: MachineDeps): Snap;
  next(snapshot: Snap, event: Event, deps: MachineDeps): MachineResult<Snap>;
  replay?(initial: Snap, events: readonly Event[], deps: MachineDeps): MachineResult<Snap>;
  getState(snapshot: Snap): string;
}
type MachineResult<Snap> = { ok: true; snapshot: Snap } | { ok: false; reason: string };
interface MachineDeps { clock: Clock; registry: DistrictCalendarRegistry; }
```

Two backings exist behind that one shape:

- **xstate** — for lifecycles that earn the state-chart viz, scenario replay, or have nested/parallel states. The ARD lifecycle ([`packages/domain/src/machines/ard`](../../packages/domain/src/machines/ard/)) is the only one today. The raw xstate machine is exported at `XSTATE_MACHINE_BY_ID[id]` for the [`@iep/ui/viz`](../../packages/ui/src/viz/) chart renderer; the unified adapter lives next to it and wraps `nextArdSnapshot` (throws) into the tagged-union result.
- **Hand-rolled reducer** — discriminated `Event` union over a transparent `{ state, context }` (or equivalent) snapshot; `next<X>State(snap, evt, deps) → { ok, snapshot } | { ok, reason }` as a pure switch. Discipline ([`packages/domain/src/discipline`](../../packages/domain/src/discipline/)) is the template. Evaluations, PWN, and transfer follow the same shape.

**Default to the hand-rolled reducer.** Reach for xstate only when the lifecycle wants the state-chart viz, has nested/parallel substates, has delayed transitions, or runs as a long-lived actor — discipline-style folds over persisted rows do not. The cost of xstate is real (opaque persisted snapshot, throws-on-rejection default, context/guard/action plumbing for deps); pay it when the chart pays you back.

**Callers consume any machine through the unified shape.** Server-action mutations build deps once (`services.machineDeps`) and call `services.<x>.machine.next(snap, evt, deps)` checking `{ ok, snapshot }`. Read paths use `services.<x>.machine.getState(snap)`. The pattern is identical across all five machines; a future generic visualizer / forensic-replay shell / scenario harness consumes `Machine<...>` without per-machine special-casing. ARD-specific helpers that don't fit the uniform interface (the opaque snapshot's `currentContext`, `validateForFinalization`) stay on `services.ard.*` alongside `services.ard.machine`.

When adding a new lifecycle: write the reducer + the adapter export (a dozen lines), register the machine in [`packages/domain/src/machines/registry.ts`](../../packages/domain/src/machines/registry.ts) with `id` / `label` / `summary` / `legalAnchor`, and add a `.machine` field to its service namespace in [`packages/services/src/composition.ts`](../../packages/services/src/composition.ts).
