# plugin3 — the foundation

> **This file is locked at 200 lines — never exceed it; trim or change instructions before adding (the cap is hard, not aspirational).**
>
> **PROTOTYPING IS THE MODE — MANDATORY & CRITICAL.** No users, no backward-compat debt: **we own all
> the code** and may delete/regenerate any of it. Wiring something *correctly* may mean editing 20 files
> + every downstream caller — do it all; never leave a half-wired seam, shim, or stub. See a bug or rough
> edge, FIX IT in the same commit (no "pre-existing, skip it"). Sweeping end-to-end changes are expected; churn is cheap, wrong seams are not.
>
> **UI — BUILD ONLY WHAT'S ASKED:** never add, remove, or restyle an element, label, or copy on a page unless explicitly requested (no unprompted descriptions, placeholders, headers, or extras).
>
> **NO MEMORY — the code + this file are the source of truth.** Do not read or write the agent memory system; recalled memories drift from the code and mislead.

A clean reimplementation of **Backstage's plugin model** on **our stack**. plugin2 proved
the product; its framework was hand-rolled and RSC-coupled. plugin3 keeps the parts that
were good (domain logic, design system, Drizzle persistence) and rebuilds the *foundation*
on Backstage's battle-tested composition + DI seams — so we never hand-roll those again.

## The six decisions this tree is built on

1. **Adopt-and-reimplement** Backstage's new-frontend-system (Extensions / ExtensionPoints /
   Blueprints / ApiRefs / app wiring) and backend DI (ServiceRef / createBackendPlugin),
   reimplemented clean — not vendored.
2. **Hybrid stack** — Backstage's frontend wiring + backend DI on top of our persistence
   (Drizzle/SQLite), our access-control + state-machine seams, and **tRPC** for typed
   mutations (these landed in the Phase-0 re-lift).
3. **No Next.js.** Two apps, the real Backstage shape: a **Vite** client SPA + a **Hono** backend
   (runtime-agnostic — the same `app.fetch` runs on Node/Bun/Deno/edge; future-proof).
4. **Our design system** (`@keystone/ui`) stays; Backstage gives us the *wiring*, not the
   components. (MUI is not used.)
5. First milestone = **framework + thin host + one trivial plugin** exercising every seam.

## Layout

```text
packages/
  config/                shared Config reader: readConfig / loadConfigFile (yaml|json), typed getters + sub-config nav
  config-schema/         per-plugin config CONTRIBUTION: `c` builder (defaults · .floor() · visibility), layered merger (provenance), Resolver, projector
  rights/                ISOMORPHIC access-control: Principal + 3-valued (Kleene) policy
                         evaluator + builders. Pure; run server-side to ENFORCE, client-side
                         to AFFORD. (plugin2's domain-rights/expression, ported.)
  state-machine/         defineFlow (xstate 5) + a Drizzle FlowStore: load → send → persist snapshots, keyed (machineId, key)
  debug/                 DEBUG() → console + one tailable /tmp file (@keystone/debug)
  dev-tools/             snapshot/inspect/matrix CLI (Playwright + LLM-resize) + the perf
                         reviewer (QueryTracker: N+1 / EXPLAIN-scan / op-budget)
  frontend-plugin-api/   contract: createExtension, ExtensionDataRef/Input,
                         createExtensionBlueprint (+ Page/NavItem/Api), ApiRef/ApiFactory,
                         RouteRef family, createFrontendPlugin, coreExtensionData, hooks
  frontend-app-api/      wiring engine: createApp → resolve specs (+ app-config overrides)
                         → build attachment tree → instantiate bottom-up → ApiRegistry (DI)
                         → route resolution
  frontend-test-utils/   renderInApp(ui, { apis }) for component tests; mountApp for full
  app-shell/             the dashboard chrome (sidebar · top bar · page) as app/layout +
                         app/nav extension overrides. STRUCTURAL skeleton lifted from
                         plugin2's HostShell; neutral self-contained styling (no design
                         system). The real visual language is prototyped separately.
  backend-plugin-api/    contract: createServiceRef/Factory (root+plugin scope; root-dep rule
                         enforced at the type level), createBackendPlugin/Module,
                         createExtensionPoint, the tRPC base (router/publicProcedure/
                         protectedProcedure/TrpcContext), coreServices (config, logger,
                         lifecycle, database, httpRouter, AUTH, ACCESS-CONTROL, AUDITOR, DEADLINES, EVENTS)
  backend-app-api/       wiring engine: ServiceRegistry (graph resolve, per-plugin scope,
                         cycle detect), createSpecializedBackend (boot order)
  backend-defaults/      default core services (logger, Config, lifecycle, Drizzle DATABASE,
                         Hono httpRouter, dev AUTH, ACCESS-CONTROL, AUDITOR, DEADLINES+sweeper (clocks-as-
                         data, flag-on-lapse), REALTIME bus) + createBackend (Hono on Node; SSE /api/events)
  backend-test-utils/    bootTestBackend → persona-scoped tRPC clients (the cross-role harness)
  ui/                    our design-system primitives (focused subset; full port follows)
plugins/                 hello = the PARADIGM (copy its shape); + 19 domain plugins (incl. interop = OneRoster sync; public = the versioned read API at /api/public/v1; files = the document ARTIFACT layer (upload/download/print) at /api/files; progress = §300.320(a)(3) reporting), -backend/-common only
  hello-common/          @keystone/plugin-hello-common  — shared contract: zod input, DTOs,
                         the ISOMORPHIC hello.greet policy, machine id; no react/hono. common-library
  hello-backend/         @keystone/plugin-hello-backend — createBackendPlugin: a tRPC router
                         (status/greet/reset + a SHARED notices board that publishes realtime)
                         enforcing policy, advancing the greeter machine, persisting to Drizzle,
                         emitting audit; + a greetings ExtensionPoint a module fills. backend-plugin
  hello/                 @keystone/plugin-hello — frontend: ApiRef-provided tRPC client; a page
                         using React Query + the isomorphic affordance + machine state; declares
                         a `cards` input + EXPORTS HelloCardBlueprint; nav item. frontend-plugin
apps/
  backend/               createBackend + hello backend → HTTP server (tsx)
  app/                   Vite SPA → createApp + hello frontend (proxies /api → backend)
e2e/                     Playwright cross-role + realtime capstone (staff posts → parent tab live)
```

## Mental model

- **Frontend** is a tree of *extensions*. Each declares `attachTo` (parent + input), the
  `inputs` it consumes, the `output` it yields, and a pure `factory`. Blueprints
  (`PageBlueprint`, `NavItemBlueprint`, `ApiBlueprint`) bake in the boilerplate. `createApp`
  resolves the tree, instantiates bottom-up, and wires the ApiRegistry. A misconfigured
  graph (missing parent, undeclared input, singleton violation, missing required output) is
  a **boot error**, not a silent drop.
- **Backend** is a set of *services* (root- or plugin-scoped) + *plugins/modules*. A plugin
  declares the services it needs in `registerInit({ deps })`; the `ServiceRegistry` resolves
  the graph (root once; plugin-scoped once per plugin via `createRootContext` + `factory`).
  Boot order: a plugin's **modules init before the plugin**, so extension points are full.
- **HTTP is Hono**: a plugin's `coreServices.httpRouter.use(router)` takes a `new Hono()`
  sub-app mounted at `/api/<pluginId>`. Handlers use the Hono context; no body-parser.
- **Mutations are tRPC**: a plugin builds a tRPC router (`protectedProcedure`, zod inputs) and
  mounts it (via `@hono/trpc-server`) at `/api/<pluginId>/trpc`. The SPA gets an **ApiRef-provided**
  typed client + drives it through **React Query** (reactive cache + invalidate-on-mutation).
  End-to-end types flow from the router (the FE imports `type Router`, erased at build).
- **Identity** flows through `coreServices.auth` → the tRPC context's `ctx.principal`. Dev
  resolves it from an `x-keystone-persona` header (the shell's persona switcher / `identityApiRef`);
  prod swaps a real impl behind the same seam.
- **Access-control is isomorphic** (`@keystone/rights`): a `Policy` is declared once (in `-common`),
  the backend **enforces** it (`coreServices.accessControl` → 403) and the frontend **affords**
  with the *same* evaluator (disable the button). 3-valued + fail-closed.
- **State machines**: a plugin owns an xstate machine and drives it through a `FlowStore`
  (`@keystone/state-machine`) over `coreServices.database` — load → guard → advance → persist.
- **Audit**: every mutation `coreServices.auditor.emit(...)` appends a row (append-only log).
- **Realtime is `coreServices.events`** (in-process bus): a plugin `publish`es a SIGNAL on a topic
  after a commit; SSE `GET /api/events` streams it (signal-only, no payload); the SPA's `eventsApiRef`
  invalidates the React Query key → refetch. Cross-role: a staff write reaches a parent's open view live.
- **Persistence is the hybrid seam**: `coreServices.database.getClient()` hands plugins a
  **Drizzle** client. SQLite today; the contract is the seam.
- **Config is contributed per-plugin** (`@keystone/config-schema`): a plugin declares a `c.object`
  schema (in `-common`); boot composes all, merges the layered config (base + federal/state/district
  overlays — defaults applied, `.floor()` may TIGHTEN never loosen, provenance kept) and hands the
  plugin its section via `coreServices.config`. `.frontend()` leaves project to the SPA at /api/config
  → `configApiRef` (secrets never ship). app-config also overrides any extension by id (`app.extensions.<id>`).
- **Cross-plugin UI composition (the Backstage pattern):** a plugin that owns a surface
  **declares a named input** and **exports a blueprint that fixes `attachTo` to it** — contributors
  call `.make()` and never import the owner's internals. `hello` models it: its page declares a
  `cards` input + exports `HelloCardBlueprint` (`attachTo: page:hello/home → cards`); a
  `createFrontendModule` can inject cards into `hello` without forking it (same-id last-wins).
- **Invariant for plugin authors:** an extension factory may read `inputs`/`config` at
  instantiation, but only touch `apis` at *render* (the registry finalizes after the tree
  builds).
- **Design-system stance:** the visual language is NOT lifted wholesale — ideas are pulled slowly
  from `design-system/` (inspiration, never exact code; heavy human input) and prototyped *outside*
  plugin3 before folding in. Only the **structural shell** lives here; `packages/ui` is a dormant
  reference, imported by nothing. UI-heavy plugins come LAST.

## Run it

```bash
pnpm install                 # from plugin3/
pnpm dev                     # mprocs: backend (:7007) + SPA (:3000) together
pnpm test                    # 617 tests   ·   pnpm -r typecheck   ·   pnpm lint (--max-warnings 0)
pnpm -C e2e test             # cross-role + realtime browser E2E (needs `playwright install chromium`)
pnpm snapshot / inspect      # route capture (full + .llm.jpg + contact sheet) / layout audit
```

## Seeding

`@keystone/seed` — named SCENARIOS run by `KS_SEED=<name> pnpm dev` (default `demo`; tests run one against `bootTestBackend`; idempotent helpers self-heal on restart). HOLISTIC fixtures (`demo`/`complex`/`veteran`) + the `stage:*` set: ONE student walked through the IEP lifecycle as CUMULATIVE steps (`seedToStage` runs the prefix, each parked at a real machine state) → boot any point of the workflow to develop/test it as the role whose turn it is.
Catalogue = [packages/seed/MANIFEST.md](packages/seed/MANIFEST.md), GENERATED from the registry (a test fails if stale; regen `pnpm --filter @keystone/seed manifest`).
Add a holistic fixture: write `seedX(deps)` + register in `SCENARIOS`; a lifecycle stage: append a step to `IEP_LIFECYCLE`.

## Status

Foundation + Phase-0 + per-plugin config + cross-role realtime + the **entire domain BACKEND lift** done;
typecheck + lint + tests green. `hello` = the exemplar (every seam over real HTTP: identity → tRPC →
access-control [**family 403**] → machine → audit → Drizzle → realtime). **UI phase:** `caseload` = 1st surface + the AGGREGATOR (backend builds a per-persona spine, enriches rows via a contributor ExtensionPoint plugins push to — never imported; FE renders the DTO).
**Collaborators** = directory edges (matter team, **Settings → Collaborators**, gated admin/case-mgr); the IEP conversation's **Participants** = that team ∪ §300.321 signers (`doc_signatures`), signing status overlaid — a collaborator (edge = access) is NOT necessarily a signer (legal slot).

## Adding a plugin — copy `hello`

`hello` is the paradigm; see [plugins/hello/README.md](plugins/hello/README.md). Every plugin is
**three packages**:

- `plugin-<x>-common` — zod inputs, DTOs, the isomorphic policies, machine ids.
- `plugin-<x>-backend` — `createBackendPlugin` with `registerInit({ deps })` building a **tRPC
  router** whose mutations enforce policies (`accessControl`), advance machines (`FlowStore`),
  persist (`database`), then `auditor.emit`. Mount it at `/api/<x>/trpc`.
- `plugin-<x>` — `createFrontendPlugin`: an ApiRef-provided tRPC client, pages using React Query
  with the isomorphic affordance, `PageBlueprint`/`NavItemBlueprint`, contributable inputs, a blueprint.

Register the backend in `apps/backend/src/index.ts`, the frontend in `apps/app/src/main.tsx`.

## Iterating — review + debug discipline (every non-trivial change)

**Verify gate, always:** `pnpm -r exec tsc … && pnpm lint && pnpm test`, then *observe real behavior* —
HTTP 200 / "I edited it" is NOT verification. Backend: boot + curl the tRPC route. **UI/visual: you MUST
render it and CONFIRM the change is present (`pnpm snapshot`, or read COMPUTED styles via a `@keystone/dev-tools`
Playwright probe) BEFORE reporting it or asking the user. You are the render loop, not the user — never tweak a
value and ask "how's that?" or re-tweak unseen across turns. If it doesn't show, read computed styles to find the
cause THAT turn (frozen Tailwind / stale `pnpm dev` → restart); never guess or blame the server without measuring.**

**Two adversarial review passes, run as subagents, fix between them:**

1. **Correctness red-team** on the changed framework/plugin code — hunt real bugs only
   (mutation atomicity, access-control fail-*open*, leaks, N+1), not style. Fix every finding.
2. **Test red-team** on the test surface — hunt tautological/under-reaching/missing tests,
   *especially a regression test for each bug pass 1 just fixed*. An invariant a fix
   established but no test guards will silently reappear. Fix, then re-run the verify gate.
   (Both passes already ran on the Phase-0 base; keep the cadence for each plugin lift.)

**Two standing rules:** (1) any change to a foundation API — a coreService, ApiRef, blueprint, or
contract field — MUST be mirrored into `plugins/hello` even if the product won't use it yet; hello is
the living proof every seam works (an unexercised seam is an untested one). (2) delete one-off
artifacts (probe/scratch/smoke scripts, throwaway tests, spent temp docs) when done — they mislead the next reader + red-team.

**Debug tools — `@keystone/dev-tools`, root scripts:** `pnpm snapshot`/`matrix` → Playwright full JPEG +
LLM-resized `.llm.jpg` (attach *that*) + contact sheet (`matrix` = route × persona — see each persona's
afford). `pnpm inspect` — layout audit (overflow/clip/scroll). For a precise visual check write a one-off
Playwright probe reading **computed styles / bounding boxes** (don't eyeball a resized jpg for px). **Perf
reviewer** — `QueryTracker` budget: no N+1/full-scan, bounded ops (template `hello-backend/helloPerf.test.ts`).
`DEBUG(...)` — tailable cross-process log. (Visual tools: `pnpm exec playwright install chromium` once + sharp.)
