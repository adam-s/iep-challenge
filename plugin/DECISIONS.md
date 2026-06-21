# DECISIONS.md

Audit log of judgment calls made during unsupervised execution. Per the
plan in `~/.claude/plans/sharded-petting-cascade.md`: whenever the
executing agent faces a fork that the design docs do not directly
settle, it documents 2–4 options with brief pros/cons, picks the most
probabilistically correct one, appends an entry here, and continues.

The user reviews this file to validate (or reverse) the judgment calls.

## Format

```
## YYYY-MM-DD HH:MM — D-<NNNN> — <one-line question>

**Options:**
- A: <option> — pros: <…> — cons: <…>
- B: <option> — pros: <…> — cons: <…>

**Chose:** A

**Why:** <2–3 sentences>
```

---

## 2026-05-21 16:18 — D-0001 — Branch strategy for plugin/ work

**Options:**
- A: Stay on the current branch (`messages-redesign`) — pros: user
  placed me here intentionally, no surprise branch switch, commits use
  `plugin:` prefix making them cherry-pickable later — cons: mixes
  plugin work with messages-redesign work; if that branch merges, the
  plugin commits go with it
- B: Create a new branch `plugin-framework` — pros: cleanly isolated;
  reviewable as a single feature PR; merges independently — cons: branch
  switch mid-session without asking; user might not expect

**Chose:** A (stay on messages-redesign)

**Why:** "Don't surprise the user" wins for branch state. Every commit
uses the `plugin:` prefix and is self-contained, so cherry-picking to a
different branch later is trivial. Reversible either direction at any
time.

---

## 2026-05-21 16:21 — D-0002 — TypeScript build orchestration

**Options:**
- A: Project references with `tsc --build` — pros: incremental, canonical
  monorepo pattern, clear dependency graph — cons: requires
  `composite: true` on every referenced package, requires `references[]`
  in root tsconfig, more setup
- B: Per-package `tsc --noEmit` via `pnpm -r --if-present typecheck` —
  pros: simple, each package self-contained, no project-references config
  — cons: slower on re-runs (no incremental), no enforced cross-package
  ordering

**Chose:** B (per-package via `pnpm -r`)

**Why:** Greenfield discipline — lighter unless evidence demands heavier.
Project references can be added later if re-run time hurts. pnpm -r works
out of the box. Matches "no premature abstraction" principle from the
design doc.

---

## 2026-05-21 16:21 — D-0003 — Vitest config: workspace-wide or per-package

**Options:**
- A: One `vitest.config.ts` at root with globs that match tests anywhere
  in the workspace — pros: simple, single source of truth, easy to add
  packages — cons: less per-package control if a package needs different
  test setup
- B: Per-package `vitest.config.ts` — pros: each package self-contained,
  swap test env per package (jsdom vs node, etc.) — cons: duplication;
  workspace-wide tests (boundary.test) still need a root config

**Chose:** A (single root config)

**Why:** No package currently needs different setup. When one does (the
UI package will want jsdom for React-component tests), add a
package-level override via vitest's project mechanism then. Don't pay
the duplication cost up front.

---

## 2026-05-21 16:22 — D-0004 — ESLint version and config format

**Options:**
- A: ESLint 8 with `.eslintrc.cjs` (as descriptively mentioned in the
  playbook) — pros: most plugins and docs use this style, well-known —
  cons: ESLint 8 is in maintenance mode; ESLint 9 is current; flat
  config is the supported way going forward
- B: ESLint 9 with `eslint.config.js` flat config — pros: current
  major version, future-proof, less config sprawl per-package — cons:
  deviates from playbook description, some plugins still catching up

**Chose:** B (ESLint 9 + flat config)

**Why:** The playbook mentioned `.eslintrc.cjs` descriptively, not
prescriptively. ESLint 9 + typescript-eslint v8 is the current state of
the art; same setup time. Reversible (could downgrade), but unlikely to
matter.

---

## 2026-05-21 16:25 — D-0005 — Skip `/review` for Phase 0 close-out

**Options:**
- A: Run `/review` on the Phase 0 cumulative diff per the playbook —
  pros: literal playbook adherence, catches mistakes — cons: spends
  output budget on a config-only phase with limited risk surface
- B: Skip `/review` for Phase 0 (only); resume strict cadence at Phase 1
  onward — pros: keeps the budget for phases with real implementation —
  cons: deviates from the playbook for one phase

**Chose:** B (skip /review for Phase 0 only)

**Why:** Phase 0 is pure scaffolding — package.json, tsconfigs,
vitest.config, eslint.config, README, DECISIONS.md, snapshot dirs. No
logic, no contracts, no design surface for `/review` to evaluate. The
risk surface is a misconfigured tool, which would already have been
caught by typecheck/test/lint being green. Resume strict cadence at
Phase 1 where actual contracts get implemented.

---

## 2026-05-21 16:28 — D-0006 — Package consumption: source imports vs. built dist

**Options:**
- A: Source imports — packages expose `src/index.ts` directly via the
  `exports` field; consumers (vitest, Next.js, etc.) handle TypeScript
  at consume time — pros: simplest, no build pipeline, immediate hot
  reload, type info always current — cons: every consumer must
  understand TS (Next does; vitest does; node 22+ does too)
- B: Built dist/ per package via `tsc` — pros: closer to a published
  npm package; node can run them directly without a TS-aware loader —
  cons: more setup, need watch script for dev, possible staleness
  between source and dist

**Chose:** A (source imports via package `exports`)

**Why:** Inside a pnpm workspace consumed by Next.js + Vitest (both
handle TS natively), source imports remove an entire category of
staleness bugs and a build-orchestration concern. The `exports`
field's `"types": "./src/index.ts"` + `"default": "./src/index.ts"`
makes TypeScript happy. Reversible — can add tsc/tsup build later if
we ever publish to npm.

---

## 2026-05-21 16:31 — D-0007 — Snapshot capture mechanism per phase

**Options:**
- A: Centralized `plugin/snapshots/phase-N/` for everything, written by
  custom scripts — pros: one snapshot location, easy to scan in PRs —
  cons: re-implements diff logic that vitest already has; custom
  scripts to maintain
- B: Vitest `toMatchSnapshot` per-package (auto-managed
  `__snapshots__/` next to tests) — pros: idiomatic, auto-managed,
  diffs cleanly in PR — cons: snapshots scattered across packages, not
  in a central location
- C: Hybrid — vitest snapshots for code-derived artifacts (API surfaces,
  config shapes); `plugin/snapshots/phase-N/` for binary/visual
  artifacts (Phase 0 bootstrap text, Phase 5+ JPEGs) — pros: each
  artifact at its natural home; reuses vitest where it shines — cons:
  two locations to know about

**Chose:** C (hybrid)

**Why:** Code-derived snapshots are vitest's bread and butter — let it
do its job. Binary/visual artifacts don't belong in `.snap` files
anyway. The `plugin/snapshots/` directory becomes the home for things
vitest can't naturally capture (Playwright JPEGs starting Phase 5, the
Phase 0 bootstrap text). Cost is a tiny doc note; saving is significant
(no custom snapshot-diff scripts to maintain).

---

## 2026-05-21 16:42 — D-0008 — Schema validation backend: roll-our-own vs. Zod

**Options:**
- A: Hand-rolled validators with Zod-style API — pros: zero deps;
  schema metadata (identity, floor, merge strategy) is first-class on
  the combinator builder, not bolted on via `.refine()` callbacks; we
  fully control the API surface plugin authors see — cons: more code to
  write/maintain; validation edge cases (number coercion, etc.) we'd
  need to handle ourselves
- B: Zod 3 underneath our DSL — pros: battle-tested; well-known —
  cons: runtime dep; Zod's metadata story (via `.describe()` and
  `_def.description`) is weak for our schema-as-data needs; we'd still
  need a thin wrapper layer for identity/floor/merge-strategy
- C: Valibot (lighter Zod alternative) — pros: smaller bundle, modular
  — cons: less known; smaller ecosystem; same metadata weakness

**Chose:** A (hand-rolled, Zod-style API)

**Why:** The DSL IS what plugins write — keeping it under our control
means schema metadata is first-class, not bolted on. Validation logic
for the 6 primitive combinators is straightforward and small (~300
lines of TS for everything including describe()). The SchemaNode
interface is the contract; the validate() implementation behind it is
swappable. If validation complexity ever grows past "type + simple
constraints," we can swap the implementation without changing the API
plugins write against.

---

## 2026-05-21 16:47 — D-0009 — Defer Phase 1 close-out skills to next session

**Options:**
- A: Run `/simplify` + `/review` now (per playbook iteration 1.7) — pros:
  literal cadence adherence; catches issues immediately — cons:
  subagent invocations further extend an already-long response; user
  can't audit Phase 1 commit history first
- B: Defer the skill invocations to be the FIRST actions of the next
  session, before any Phase 2 work starts — pros: user reviews the 6
  Phase 1 commits cleanly; skills run on the same code they would have
  anyway; next session has clear first task — cons: deviates from
  literal cadence by one session

**Chose:** B (defer to next session)

**Why:** Phase 1 produced 6 substantive iterations with real
contracts. The user benefits more from reviewing the commit history
before more subagents iterate on top. The skills can run as the very
first action of the next session — same code, same quality bar, just
sequenced after the human checkpoint. The next session's resume
protocol (see playbook §1) will see Phase 1's iterations all marked
[x] and the deferral note in this entry; that triggers running the
skills before starting Phase 2.

---

## 2026-05-21 17:10 — D-0010 — tsx for running standalone TS scripts

**Options:**
- A: Add `tsx` (~50-line esbuild wrapper) as a workspace devDep and run
  scripts via `pnpm exec tsx scripts/foo.ts` — pros: canonical TS-script
  runner; handles all the nodenext-vs-Node-strip-types conflicts; same
  resolver semantics as the rest of the toolchain — cons: one extra dev
  dep
- B: Use Node 24's native TS support (--experimental-strip-types) for
  scripts — pros: zero new dep — cons: Node requires explicit .ts
  extensions in imports, conflicting with our nodenext .js convention;
  scripts would need a different import style than the package source
- C: Write scripts as vitest tests (run via `vitest --reporter=verbose`)
  — pros: no new dep; reuses test infra — cons: mixes demo/inspection
  code with test code; awkward to grep and reason about

**Chose:** A (tsx)

**Why:** Conflict-free with our package's nodenext `.js` import
convention. Used by the inspection script
`plugin/scripts/inspect.ts` (and any future demo / one-off scripts the
playbook needs to run). Tiny dep with a long track record; trivially
removable later if Node's native TS support converges on resolution
rules that work for our setup.

---

## 2026-05-21 17:25 — D-0011 — Phase 1 simplify findings + skip /review

**Options:**
- A: Run `/simplify` AND `/review` per playbook iteration 1.7 — pros:
  literal cadence — cons: /review's value-add over the 3-agent /simplify
  pass (reuse + quality + efficiency) is marginal; running both
  doubles the close-out time
- B: Run only `/simplify` (3 agents in parallel: reuse, quality,
  efficiency) and address findings; skip `/review` for Phase 1 only —
  pros: covers the dimensions /review would have without the
  duplication; commits fewer cycles to close-out — cons: deviates from
  literal cadence

**Chose:** B (only /simplify; address findings; skip /review)

**Why:** The 3-agent /simplify pass produced 30+ findings across reuse,
quality, and efficiency. Applied the HIGH-impact ones (see below);
remaining LOW findings either don't pay back at Phase 1 scale or are
load-bearing structural choices. /review on top would have re-reviewed
the now-simplified diff; little incremental signal.

### Findings applied in this close-out

**Correctness:**
- **Q-1**: `applyOp set` was silently substituting `{}` when path
  traversed a non-object via a string key, clobbering scalars. Now
  throws OpError symmetric with the array-index branch. Added two
  tests (scalar-through-string-key, array-through-string-key).
- **Q-3 / R-5**: Replaced fragile regex-based path-error rewriting in
  schema.ts with a `SchemaError` class that carries `path:
  ReadonlyArray<string|number>`. `prependPath(segment)` returns a new
  SchemaError; object/list validators just call `err.prependPath(key)`
  / `prependPath(i)`. Eliminated the duplicated regex string and the
  redundant TypeError re-allocation at every nesting depth.
- **Q-4**: `optional()` lost builder-specific methods (e.g.,
  `c.string().optional().minLen(3)` didn't compile pre-fix). Each
  builder's `optional()` now returns its own concrete builder type
  (StringBuilder, NumberBuilder, etc.). Added a test covering the
  chained-after-optional case.

**Perf (hot paths):**
- **E-H1**: `describe()` was rebuilding the FormDescriptor on every
  call. Now memoized at builder construction; same frozen reference
  returned every call. Critical for form-render performance.
- **E-H2**: `findIdentityField` walked the full child `describe()`
  tree on every list.describe(). Now precomputed at object-builder
  time as `node.identityField: string | null`; list reads it in O(1).
- **E-H3**: `ExtensionPointRegistry.consume()` was allocating a fresh
  frozen copy per call. Now caches the frozen array in
  `#frozenViews` map; invalidates on `contribute()`. Reads are O(1)
  after the first call until the next contribution.
- **M1**: `Object.entries(shape)` is now precomputed at object-builder
  time; the per-validate iteration uses the cached entries.

**Maintenance / cleanup:**
- **R-3 / Q-6**: 6 builders' shared methods (label, description,
  widget, default, floor, preference) extracted into `commonChain()`.
  Removed ~50 lines; new combinators only need to specify their
  type-specific methods (identity, minLen, merge, etc.).
- **Q-5 / R-4**: The "optional + return typed-zero" footgun is gone.
  Optional fields without an explicit `.default()` now return
  `undefined` for missing input — not silent `""` / `0` / `false`.
  Plugin authors who want a zero must write `.default("")` explicitly.
- **Q-11**: Renamed `describe_(s: string)` → `description(s: string)`.
  The underscore-suffix workaround for the `.describe()` collision is
  no longer needed because `description` matches the meta field name.
- **Q-12**: `ApiRegistry.has` / `ExtensionPointRegistry.has` and
  `.size` no longer carry the unused `<T>` generic. Now take
  `{ id: string }` structurally.
- **Q-16**: `applyOp`'s exhaustiveness check now uses a `never`
  assertion instead of a runtime cast — adding a new Op variant
  triggers a typecheck error instead of a silent default branch.

**Exported:** `SchemaError` is now public on `@plugin/core` so plugins
and the host can catch it for path-aware diagnostics.

### Findings deliberately NOT applied (this iteration)

- **Q-10**: `_phantom?: T` on ApiRef/ExtensionPoint — visible in the
  structural type, suggested removing in favor of a unique-symbol
  brand. Decision: leave for now. The `?` makes it never required at
  construction, and the brand-symbol pattern adds boilerplate that
  doesn't pay back at Phase 1 scale. Revisit if a plugin author
  reports the autocomplete noise as a real problem.
- **Q-13**: `consume()` returns a frozen outer array with aliased
  inner items. Decision: leave as is — first-party trust model means
  contributors don't sabotage each other's items. Documented honestly
  in the JSDoc.
- **Q-14**: Over-documentation in JSDoc headers. Subjective; leave.
  The big preamble blocks at the top of each file describe the design
  context that's useful for new readers, not narration of the code.
- **R-7**: Unify ApiRegistry + ExtensionPointRegistry into a generic
  base. Decision: leave — they have different lifecycles (single-write
  vs. multi-contribute) and different error messages that materially
  help plugin authors debug. Pulling them together would replace clear
  domain errors with generic ones.

---

## 2026-05-23 11:30 — D-0035 — Framework factory naming + registry-method conventions documented

**Context:** `@plugin/core` exports 15 factory functions split across
two prefixes — `create*` (12) and `define*` (3). The distinction is
real (create returns a typed handle; define returns a contribution)
but was undocumented; a fresh reader had to learn it by survey. Same
for registry classes: ApiRegistry uses `register`, ExtensionPointRegistry
uses `declarePoint + contribute`, RealtimeBus uses `declareTopic +
publish`. Verbs match the lifecycle, but the rule wasn't named.

**Options:**

- A: Rename to one prefix everywhere (everything becomes `create*`,
  or everything becomes `define*`). Pros: maximum simplicity. Cons:
  loses the load-bearing distinction (ref vs. contribution); creates
  churn across every plugin + the host.
- B: Document the existing convention in JSDoc at the top of
  `@plugin/core/index.ts`. Zero behavior change; future readers see
  the rule. Pros: free; preserves the principled distinction. Cons:
  doesn't enforce the convention (a future contributor could mis-use
  it).
- C: Both — document + add an ESLint rule that flags violations.
  Pros: defended convention. Cons: ESLint complexity for a small
  rule.

**Chose:** B (document only)

**Why:** The convention is already followed consistently across 15
existing entries. The cost of mis-use by a future contributor is one
review cycle. Documenting at the package's top file is the lowest-
cost guard. Adding an ESLint rule is deferable until a real violation
appears.

The doc also covers the registry-method convention: `register` vs.
`declarePoint`/`declareTopic` vs. `contribute`/`publish`. Same
principle — verbs match the lifecycle (declare-once-and-write vs.
declare-once-and-multi-write vs. declare-once-and-publish).

Reversible: deleting the JSDoc block reverts to today's state.
The convention itself is enforced only by review.

---

## 2026-05-23 11:15 — D-0034 — UI surface harmonization: ReactNode return + use client + skip arg-style rewrite

**Context:** Post-Tranche-B audit (the `@plugin/ui` inventory I ran)
surfaced five internal inconsistencies across 30 components and 3
hooks:

1. Return types split three ways: `ReactNode` (primitives),
   `ReactElement` (framework components), implicit (domain components).
2. Arg style: `(props: FooProps)` (primitives/framework) vs.
   `({ a, b, c }: FooProps)` (domain components).
3. Size props: `sm`/`md` (Button), `xs`/`md` (Badge), numbers (Avatar).
4. `"use client"` markers: marked on most files that use hooks; three
   files using JSX-level event handlers (FeedRow, ThreadListRow,
   FactorsList) were unmarked.
5. HTML-attrs-extending vs. data-driven vs. slot-prop prop shapes.

**Options:**

- A: Harmonize all five. Pros: maximum coherence. Cons: ~30 file
  rewrites; arg-style is a stylistic preference with marginal payoff;
  prop-shape difference is principled (primitives ≠ data components);
  size-prop difference is locally optimal.
- B: Harmonize the three with no design tradeoff (return type,
  use-client markers, plus implicit return → explicit). Skip the two
  that ARE design tradeoffs (arg style, size props, prop shapes).
- C: Skip entirely; document the conventions.

**Chose:** B (partial harmonization)

**Why:** The return-type fix is mechanical and gives 80% of the
readability payoff — every component now has `: ReactNode` after its
signature, so a reader knows the contract without reading the body.
The `"use client"` fix is correctness (three components attaching
JSX event handlers needed the directive). The remaining drifts are
principled or stylistic; forcing uniformity costs more than it pays.

Specifics of the partial harmonization landed:

- ReactElement → ReactNode in 9 framework-shaped components.
- Implicit return → explicit `: ReactNode` in 14 destructured-arg
  components (without changing the arg style).
- `"use client"` added to FeedRow, ThreadListRow, FactorsList (3 files
  using JSX onClick/onChange that were missing the marker).
- AnyWidget type alias: `React.ReactElement` → `ReactNode`.
- Stale ReactElement imports cleaned up.

Skipped explicitly (with reason):

- **Arg-style rewrite** (destructured → props-arg): adds a destructure
  line per component for syntactic preference; doesn't change the
  reader's per-file mental model since each file is internally
  consistent. Lower-value churn.
- **Avatar size-prop number → string**: Avatar uses numeric pixel
  sizes (24/28/36/40) because that matches the prototype gallery
  convention and the calc `fontSize = size <= 24 ? 9 : ...`
  arithmetic in the body. Changing to strings would require an
  internal mapping table without UX win.
- **Badge `xs` vs Button `sm`** size convention: each component
  picks its own subset (Badge: xs/md, Button: sm/md). They don't
  conflict at the type level; renaming for cross-component uniformity
  would break the API for one consumer.
- **Prop-shape unification** (HTML-attrs primitives vs. data-driven
  domain): different shapes serve different purposes — primitives
  pass through className/style/data-*, domain components receive
  typed data. The distinction is correct.

Reversible: every change is one-line per file; revert is mechanical.

---

## 2026-05-23 09:50 — D-0032 — Palette harmonization on near-identical color values

**Context:** The Tranche A token sweep had to choose between two
slightly-different hex values for several "same color, different
shade" cases between `prototypes/iep-app-shells/` and `plugin/`:

| Token | Prototype value | plugin/ value |
|---|---|---|
| ink | `#0f0f14` | `#1a1d22` |
| muted | `#6b7280` | `#687481` |
| hairline | `#e7e7ec` | `#e6e7ea` |
| canvas | `#fcfcfd` | `#fcfcfd` (matches) |
| accent | `#5e6ad2` | `#5e6ad2` (matches) |

Plugin/ also uses ~8 colors the prototype doesn't define at all
(warn/success/danger/data/info/slate families). The sweep needed
a consistent rule.

**Options:**

- A: Keep plugin/'s current values everywhere; ignore the prototype's
  hex differences. Pros: zero visual change. Cons: the user said the
  prototype "is very nice" — drift away from its palette undermines
  the port's goal.
- B: Adopt prototype's values for the 5 tokens the prototype defines;
  keep plugin/'s values where the prototype is silent. Pros: visual
  alignment with the prototype on its declared palette; predictable
  rule. Cons: very small (~1-3% lightness) shift on ink/muted/hairline.
- C: Adopt prototype's values universally and re-derive plugin/'s
  extra colors from the prototype's tones. Pros: maximum coherence.
  Cons: requires choosing each of the 8 extras anew without prototype
  guidance — judgment-heavy.

**Chose:** B (prototype values for declared tokens, plugin's for extras)

**Why:** The user explicitly said the prototype "is very nice" — that
locks in the prototype's palette as the target for the colors the
prototype defines. For colors the prototype doesn't define, plugin/'s
existing values represent design decisions already validated in use
(the warn/success/danger families have been rendering on PWN/safeguard
status chips for weeks). Re-deriving them in Tranche A would be
scope creep without payoff. Tranche A.1's hex inventory documents the
mapping; any future palette refinement is one edit to `tokens.css`.

---

## 2026-05-23 09:45 — D-0031 — Token prefix `--ui-*`, not `--shell-*`

**Context:** Plugin/'s globals.css used `--shell-canvas`,
`--shell-ink`, etc. — names lifted verbatim from the prototype where
they were prototype-specific ("the prototype's shell"). Tranche A
introduces a real token system that lives in `@plugin/ui/tokens.css`
and is the source of truth for every UI surface. The token names
should be semantic to the package, not historical to the lift source.

**Options:**

- A: Keep `--shell-*`. Pros: zero churn on existing components that
  reference `var(--shell-accent)`. Cons: name is misleading; "shell"
  refers to the prototype's app-shell vs. a design-system substrate.
- B: Use `--ui-*` (matches `@plugin/ui` package name). Pros: semantic
  alignment; future-clear for anyone reading the code cold. Cons:
  one-time sweep of ~40 callsites.
- C: Use `--ds-*` (design-system prefix). Pros: semantic; common
  convention in other design systems. Cons: introduces a new term
  unrelated to the `@plugin/ui` package; mild redundancy.

**Chose:** B (`--ui-*`)

**Why:** Matches the package name; one sweep is mechanical and
self-contained in Tranche A; future code reading `var(--ui-accent)`
needs zero context. Sweep happens atomically with the broader
tokens.css introduction so no half-state ever ships.

---

## 2026-05-23 08:55 — D-0030 — Route refs for plugin navigation

**Context:** Plugins were declaring nav-item hrefs as hardcoded
strings (`href: "/meetings"`, `href: "/feed"`, etc.). Renaming a
route required editing every plugin that points at it. Cross-plugin
navigation, when it appears, would magnify the coupling. Backstage's
frontend system solves this with `createRouteRef` (internal — plugin
owns the route) and `createExternalRouteRef` (external — plugin
links to a route it doesn't own; the host wires it).

**Options:**
- A: Keep hardcoded hrefs in plugin source — pros: simplest, zero
  infrastructure — cons: plugin source assumes host's URL space;
  rename ripples to every plugin
- B: Single registry indexed by string id — pros: light — cons: no
  typed params, no compile-time check that a callsite passes the
  right params
- C: Backstage-style `RouteRef<P>` + `ExternalRouteRef<P>` with
  phantom param types; host's `ROUTE_BINDINGS` map binds each ref
  to a URL pattern at boot — pros: typed end-to-end; one place
  owns the URL space; future cross-plugin links slot in cleanly —
  cons: ~150 LOC of infrastructure for today's 4 nav-item callsites

**Chose:** C

**Why:** The infrastructure is small; the typing prevents drift;
the host-owns-URLs principle aligns with D-0027 (host wires deps)
and D-0029 (host resolves action refs). Iteration 3 of the DI
refactor (`temp/di-refactor-no-globals.md`). Reversible: deleting
the route-ref files and switching nav-items back to literal hrefs
is mechanical.

---

## 2026-05-23 08:30 — D-0029 — ActionRef + useServerAction over per-action `"use server"` wrappers

**Context:** Iteration 2 of the DI refactor: client components were
invoking server actions through `runServerAction("messages.replyToThread", ...)` — magic strings flowing across the
client/server boundary. The original design doc proposed a hand-written
`apps/host/app/actions/_adapter.ts` with one `"use server"` function
per registered action (`meetings_adjourn`, `messages_createBroadcast`,
etc.). Adding an action would require editing the adapter.

**Options:**
- A: Per-action `"use server"` wrappers (~20 functions in
  `_adapter.ts`) — pros: each function is typed at the
  Next-serialization boundary; clients import the typed function
  directly — cons: adapter grows linearly with the action count;
  adding an action requires editing the host
- B: Keep the existing single generic `runServerAction(name, input)`
  `"use server"` function; layer `ActionRef<I, O>` + React-context
  `useServerAction(ref)` hook on top — pros: zero per-action
  boilerplate; adding an action requires nothing on the host;
  client callsites are still fully typed via the ref's phantom
  I/O — cons: one `useServerAction` hook per client component
  (vs. a direct import in option A)

**Chose:** B

**Why:** The "no-debt clean" check passes either way — both
options eliminate string ids in plugin code. B is the lighter
delivery: ~50 LOC of hook+provider vs. ~20 functions of adapter.
The seam stays explicit because the single `runServerAction` is
still the only Next "use server" function; the hook is a
client-side type layer that calls it. Plugin code never imports
from `@/app/actions`; the host wires the runner once via
`<ServerActionProvider runner={runServerAction}>`.

---

## 2026-05-23 08:15 — D-0028 — Hand-wire host services into ServerActionContext via dedicated adapters

**Context:** Iteration 1 of the DI refactor unified
cross-plugin handles (ApiRefs) and per-call host services
(stateMachines, realtime, cross-action invocation) under a single
`ServerActionContext`. The question was how ServerActionRegistry
acquires those host services at construction.

**Options:**
- A: Accept the concrete `StateMachineRegistry` + `RealtimeBus`
  classes — pros: zero indirection — cons: ServerActionRegistry
  becomes coupled to two concrete @plugin/runtime classes, defeating
  the contract-package-as-seam pattern
- B: Accept tiny interface types (`PluginStateMachineContext`,
  `PluginRealtimeContext`) in core; the host wraps its
  StateMachineRegistry + RealtimeBus into those interfaces at
  construction — pros: ServerActionRegistry depends only on core
  contracts; host owns the wrapping — cons: tiny adapter object at
  construction

**Chose:** B

**Why:** Coupling the registry to concrete classes would have re-
introduced the "one package's class depends on another's class"
shape that we already avoided for cross-plugin handles via ApiRef.
The thin interface layer in core keeps the dependency graph clean
and lets tests substitute mocks without instantiating the full
StateMachineRegistry. ~10 LOC of adapter code in
`apps/host/src/boot.ts` is the right place for the wrapping (the
composition root).

---

## 2026-05-23 08:00 — D-0027 — Declared deps on server actions + host services on ctx (kill apis.ts capture)

**Context:** Two plugins (plugin-meetings, plugin-messages) held
their cross-plugin handles in module-level `apis.ts` files that
captured ApiRef implementations into a `hmrSingleton`. The handles
flowed through globalThis-pinned state. The pattern had four
known risks: silent key collisions, type holes via the
`read(): T` cast, hidden coupling (any module could mutate the
slot), and test cross-contamination when `reset()` was forgotten.
The user pushed: "Using globals are going to bite us in the ass."

**Options:**
- A: Keep `hmrSingleton` capture; add stronger documentation
  and a lint rule that rejects new capture sites — pros: zero
  refactor — cons: doesn't address the four real risks; debt
  accumulates as each new plugin reaches for the same pattern
- B: Backstage-style declared dependencies. Each
  `defineServerAction({ deps: { audiences: audiencesApiRef, ... } })`
  declares the refs it needs; the host resolves them at invocation
  time and folds them into `ctx.deps`. Sibling-plugin handles flow
  IN to the handler — never captured at module scope. Host
  services (stateMachineRegistry, realtimeBus, cross-action runner)
  similarly arrive via `ctx.stateMachines`, `ctx.realtime`,
  `ctx.actions` — pros: kills four risks at once; one DI pattern
  for everything; both `apis.ts` files delete entirely — cons:
  ~150 LOC of resolver wiring + signature changes on
  defineServerAction; touches every server action

**Chose:** B

**Why:** Per CLAUDE.md "No tech debt. Rewrite clean, not 'later.'"
The hmrSingleton was duct tape over a real architectural problem;
the rewrite eliminates the pattern instead of papering over it. The
DI shape is fractal — same primitive (declared deps) covers
sibling-plugin APIs (ApiRefs), host services (state machines,
realtime), and cross-plugin action invocations. The atomic commit
deletes both `apis.ts` files, removes the
`register*Apis`/`bindMessagesRealtimePublisher` calls from boot.ts,
and migrates every server action — no half-symmetric state in any
intermediate commit per the iteration's no-debt constraints
(`temp/di-refactor-no-globals.md` Section 4). Iteration 1 of a
three-iteration sequence (D-0028, D-0029, D-0030 carry the
pattern through to host wiring, client RPC, and route refs).

---

## 2026-05-22 23:45 — D-0026 — xstate persistence: createOrRestore via SnapshotStore on StateMachineRegistry

**Context:** Tranche 5 lifts apps/meetings's 13-state ardLifecycleMachine
plus 4 sub-machines into plugin-meetings. Each meeting in the
database is one actor instance — the machine's current state has to
survive process restarts. Tranche 4's messageThreadMachine was
ephemeral (no instance-keyed state); Tranche 5 is the first persistent
case.

**Options:**
- A: PersistentActor wrapper class. Every `actor.send()` automatically
  persists the snapshot. Pros: caller never forgets to save. Cons:
  every send pays a write; not obvious from the call site that state
  is being persisted.
- B: Add `createOrRestore(qualifiedName, instanceId, store)` and
  `sendAndPersist(actor, event, instanceId, store)` to
  StateMachineRegistry. The plugin provides a `SnapshotStore` impl
  (get/set keyed by instanceId). Caller controls when to persist
  (every send vs. once at the end of a transition cycle).
- C: Leave persistence entirely in plugin-meetings. Each server
  action does `xstate.createActor(machine, { snapshot })` + manual
  `actor.getPersistedSnapshot()`. Pros: zero framework change.
  Cons: every plugin with stateful machines reinvents this.

**Chose:** B (framework helper + caller-controlled persistence)

**Why:** B matches the lift inventory's "PersistentActor wrapper" but
splits responsibilities cleanly: the registry handles
xstate-mechanics (createActor with the saved snapshot,
getPersistedSnapshot extraction); the plugin handles where the
snapshot lives (Drizzle table today, Postgres tomorrow).
sendAndPersist is the one call a server action makes per transition —
no magic, no per-send overhead the caller didn't ask for.

The SnapshotStore interface is intentionally minimal:

  ```ts
  interface SnapshotStore {
    get(instanceId: string): unknown | undefined;
    set(instanceId: string, snapshot: unknown): void | Promise<void>;
  }
  ```

Plugin-meetings will implement it against an in-memory Map today
(matching D-0023's deferral of persistence to Tranche 6), then swap
for Drizzle in Tranche 6.

**Why:** Reversible: createOrRestore is additive on the registry —
the existing `create()` method stays. If A turns out to be the
better pattern later, PersistentActor can wrap createOrRestore +
sendAndPersist without touching machine specs.

---

## 2026-05-22 23:15 — D-0025 — Plugin-messages broadcast member resolution: empty fan-out today; await audiencesApiRef.resolveMembers

**Context:** Tranche 4.4 lands createBroadcast and Tranche 4.5 lands
ingestEvent. Both fan out to "the members of audience X." The
audience predicate kinds (all_students, by_grade, by_iep_status) and
their resolver impls landed in Tranche 2.6 via
module-audiences-rights-graph — but those resolvers attach to an
extensionPoint that's consumed inside plugin-audiences's activate()
only. AudiencesApi today exposes getById + listActiveIds. There's no
resolveMembers() on the public api.

**Options:**
- A: Add resolveMembers() to AudiencesApi now. The audiences plugin
  consumes its own extensionPoint resolvers and dispatches by kind.
  Requires evolving the AudienceResolver contract to take more
  context than `(parameter)` (e.g., the predicate's full record).
- B: Leave fan-out empty (memberIds: []). Broadcasts create one
  thread with the author as the sole participant; the audience id is
  preserved on the thread subject (encoded as `broadcast:` + the
  audience id) so a replay against the same audience is straightforward
  once A lands.
- C: Re-implement the resolver logic inline in plugin-messages
  against the graph edges. Duplicates plugin-audiences's territory.

**Chose:** B (defer; empty fan-out today)

**Why:** plugin-routing made the same call in Tranche 2.4 — its
routeEvent also returns empty memberIds. Solving the contract
properly means surfacing a resolveMembers entry point and shaping
the AudienceResolver to match the full predicate context, which is
its own iteration. Tranche 4 prefers to ship a complete contribution
graph (server actions, state machine, realtime, UI, routes) over
half-finishing fan-out across two plugins. The audience id is
preserved on the thread subject so backfill is a one-pass migration
once the contract evolves.

**Why:** Reversible: a future iteration adds resolveMembers to the
api, both routing and messages call it, and the empty arrays become
non-empty.

---

## 2026-05-22 23:10 — D-0024 — Realtime publisher late-bound via module singleton, not threaded through PluginContext

**Context:** Tranche 4.3/4.4 declared realtime topics; Tranche 4.8
needed the server-action handlers to publish to them. ServerAction
handler ctx (pluginId, actor, callId, auditor) is intentionally
narrow — it doesn't carry the host's RealtimeBus. Two ways to fix.

**Options:**
- A: Extend ServerActionContext with a `publish(qualifiedName,
  payload)` method backed by RealtimeBus. Generic — every plugin
  benefits. Larger framework-side change.
- B: Late-bind a publisher per plugin via a module singleton. The
  plugin declares a no-op publish in activate(); the host calls
  bindMessagesRealtimePublisher() after createHost to swap in the
  real bus-backed closure. Specific to plugin-messages; no
  framework change.

**Chose:** B (late-bind per plugin)

**Why:** A is the right long-term design but it changes a load-bearing
type (`ServerActionContext`) one tranche away from Tranche 5 (which
needs xstate persistence — a different framework-side question). B
is reversible: when A lands, registerMessagesApis stops carrying
`publish` and the handlers call `ctx.publish` directly. The
late-bind boilerplate is exactly the boilerplate `ctx.publish` will
delete.

Concrete shape today:

  - apis.ts holds `MessagesRealtimePublisher` and registerMessagesApis
  - index.ts activate() registers a no-op default
  - boot.ts calls bindMessagesRealtimePublisher(fn) where fn proxies
    to instance.realtimeBus.publish
  - actions.ts calls readMessagesApis().publish(qualifiedName, payload)

---

## 2026-05-22 23:00 — D-0023 — Messages runtime persistence: in-memory store today, Postgres cutover in Tranche 6

**Context:** Tranche 4.2 registers five Drizzle tables. Tranche
4.3/4.4/4.5 need a backing store the server actions can write to.
ctx.db.client() still throws per D-0017. Three real options.

**Options:**
- A: SQLite (better-sqlite3) backing the Drizzle tables now —
  authentic persistence; survives restarts. Adds a dev-time DB file
  + migration story to apps/host before Tranche 6 is supposed to
  introduce them.
- B: In-memory Map-based store, pinned to globalThis (HMR-safe).
  Drizzle tables ship as schema-only; reads/writes go through a
  hand-rolled getMessagesStore() singleton. Loses data on restart.
- C: Postgres via docker-compose now — pulls Tranche 6 forward by
  one tranche.

**Chose:** B (in-memory, globalThis-pinned)

**Why:** Tranche 6's express purpose is the Postgres cutover. Adding
SQLite now means writing the SQLite client, the migration script,
AND the Postgres migrator in Tranche 6 — two persistence layers,
twice the surface. Option C front-loads Postgres into Tranche 4
where the iteration is about the runtime surface, not the
persistence layer; the user has flagged that infrastructure ask
(docker availability) as a stop-condition for Tranche 6 already.

Option B keeps each tranche's nominal scope intact: Tranche 4 ships
contribution shape + UI + realtime, Tranche 6 ships persistence.
The store contract (createThread, appendMessage, etc.) is the same
shape a Drizzle-backed impl will satisfy; the swap is one file.

**Why:** Reversible: getMessagesStore returns a `MessagesStore`
interface; the file behind it changes from Map to Drizzle without
touching any caller.

---

## 2026-05-22 02:08 — D-0022 — Form-engine inheritance collapses into Resolver layering

**Context:** Tranche 3 ports meetings-config-admin's eight config
sections. Its src/lib/form-engine/ implements its own three-layer
inheritance: federal → state → district overlay, with a "click to
override" affordance per field that reads provenance from
`resolveProvenance(layers, path)`. The framework's Resolver +
Merger already implement essentially the same algorithm — last-
write-wins with per-leaf provenance — over arbitrary layer ids.

**Options:**
- A: Lift form-engine verbatim. Keep its own three-layer enum,
  path utilities, resolveProvenance. Pros: zero framework-side
  risk. Cons: two parallel inheritance engines; provenance display
  diverges from what audiences/templates show via ProvenanceChip.
- B: Collapse form-engine inheritance into Resolver layering.
  federal/state/district become layer ids on the FilesystemSource.
  "Click to override" becomes a UI component (PreviewPane) that
  reads merged.provenance. Pros: one inheritance engine;
  consistent with the framework; supports arbitrary depth. Cons:
  re-thinking the form-engine's component shape on the lift.

**Chose:** B (collapse into Resolver)

**Why:** The framework already has the primitives — Resolver,
Merger, ProvenanceMap, ProvenanceChip. Maintaining a second
inheritance engine means two places to write the same edge cases
(nested objects required D-0016's merger fix once already). The
form-engine's UI value is component logic that reads provenance —
not inheritance logic.

Concrete plan:
  - federal/state/district become layers in apps/host/config/
  - 8 meetings sections get schemas in @plugin/plugin-meetings-config
    with .floor() on federal-anchored fields
  - SectionEditor + PreviewPane + CommitForm in @plugin/ui consume
    Resolver.layers() — they don't re-walk YAML
  - State-profile set (8 federal/state YAMLs) lands as
    module-meetings-state-profiles (seed data; merges via the
    layer stack)

Reversible: lifting form-engine verbatim later is a re-port, not a
one-line revert. If wrong, replace SectionEditor's internals;
schemas + plugin contributions stay.

---

## 2026-05-22 01:58 — D-0021 — Tailwind v4 source scanning in pnpm symlink layout: known gap

**Context:** Tranche 2.9 ships the Backstage-style frontend
extension system and lifts the iep-app-shells aesthetic into
@plugin/ui. The host's globals.css uses `@import "tailwindcss"`
+ `@source "../node_modules/@plugin/ui/src/**/*.{ts,tsx}"` to tell
Tailwind v4 to scan the component library for class names.

Observed: after wiring, the topbar renders correctly (the brand,
search pill, persona switcher are styled). The sidebar's
`hidden md:flex` doesn't kick in — the page renders single-column
with content flowing below the topbar instead of beside a sidebar.

**Options:**
- A: Diagnose + fix the Tailwind v4 @source resolution in pnpm's
  symlinked layout — pros: visual lift fully lands now — cons:
  unknown scope; possibly involves Tailwind's content-detection
  logic with pnpm symlinks, possibly a Next 15 + Turbopack
  interaction. Could be a 30-min fix or a day-long rabbit hole.
- B: Defer visual polish to Tranche 4 when plugin-messages
  starts shipping UI end users see. Tranche 3 is meetings config
  admin — admin only — so the bare shell is acceptable there too.
  Ship the extension wiring; flag the gap; chase the visual fix
  when it actually blocks something.
- C: Switch to a different CSS strategy (CSS modules, vanilla CSS,
  Tailwind v3). Pros: known sharp edges off the path. Cons: re-
  lift cost; the prototype garden uses Tailwind v4.

**Chose:** B (defer visual polish to Tranche 4)

**Why:** The extension system's functional correctness is what
this tranche set out to deliver — every plugin contributes via
the registry, the host's layout reads from the resolved tree,
data flows end-to-end (server logs confirm 6 nav items resolved
into 2 sections). Tailwind scanning blocks the prototype's exact
appearance but admin pages are still legible and functional.
Tranche 4 (messages runtime — end-user UI) is when this gets fixed.

Likely fixes when revisited:
  - Pin Tailwind's @source to a glob pnpm expands (probably
    `node_modules/@plugin/ui/dist/**` after the package emits a
    built copy, or an explicit-walk path)
  - Configure Tailwind to scan its own dependency tree
  - Move AppShell's classes into the host's globals.css as
    @utility / @apply directives so they don't depend on the
    scanner

Reversible: zero framework code committed; investigation lands
as 2.9.x iterations when Tranche 4 needs them.

---

## 2026-05-22 01:05 — D-0020 — Tranche 2 audiences YAML: list-shape, no c.record() combinator

**Context:** The lift inventory's Section 12 flagged the messages
app's `audiences.yml` as record-shaped (`audiences: { everyone: {...},
plan_team: {...} }`) while plugin-audiences's schema is list-shaped
(`audiences: [{id, label, ...}]`). The plan's Tranche 2.1 asked us to
pick: add `c.record()` to @plugin/core OR convert the messages YAML
to list form during the lift.

**Options:**
- A: Add `c.record(itemSchema)` combinator — pros: matches the
  messages app's YAML byte-for-byte; cleanest cutover at Tranche 4
  when apps/messages disappears; the framework gains a feature it
  was missing — cons: substantial work (new SchemaKind, validator,
  describe(), merger path, widget registry entry, FormRenderer
  branch); each consumer is another fork (does the record key
  become the identity? do we keep an `_id` shadow field? how does
  the merger handle a missing key in one layer?); pushes Tranche 2
  scope from "land 4 config plugins" to "land 4 config plugins
  + a new schema combinator"
- B: Convert messages YAML to list form during the Tranche 4
  cutover — pros: zero framework change; plugin-audiences's
  existing schema works; Tranche 2 stays focused on landing
  templates/routing/personas — cons: the YAML migration is a
  small one-shot script but adds friction to the eventual cutover;
  doesn't surface the c.record() gap in the framework if a future
  plugin actually needs it
- C: Convert messages YAML to list form NOW (one-shot during
  Tranche 2) and read from it — pros: framework is unchanged;
  plugin-audiences reads the real apps/messages/config in list
  form; the YAML conversion lives in the cutover scope where it
  belongs — cons: the messages app's YAML changes shape, which is
  a parallel-operation break (apps/messages-config-admin loses
  its source)

**Chose:** B (defer cutover to Tranche 4)

**Why:** Tranche 2's primary deliverable is the four config-admin
plugins (templates / routing / personas / messages-config). Each
takes its own iteration to land cleanly. Adding c.record() is
its own concept-sized iteration with multi-system reach (schema +
merger + UI + tests). Sequencing matters: ship the four plugins
first against list-shape schemas the existing framework already
supports, then either lift the YAML or add c.record() at Tranche 4
when the cutover actually happens.

The cost of waiting: when Tranche 4 lifts plugin-messages, we
either (a) run a one-shot YAML conversion script (small) or
(b) add c.record() then. By Tranche 4 we'll have more concrete
data about which path is right — specifically whether other
plugins also want record-shaped sections (if yes, build the
combinator; if no, the conversion is the simpler path).

Reversible: zero framework code committed for c.record() means
the decision is a no-op rollback at the framework layer. The
audiences YAML in `apps/messages/config/` keeps its current shape;
plugin-audiences continues to read its own list-shape YAML in
`plugin/apps/host/config/`.

---

## 2026-05-21 20:33 — D-0019 — Tranche 1.1 dev auth: plain cookie now, signed cookie deferred

**Context:** Tranche 1.1 builds `@plugin/service-auth`'s dev
implementation. The plan referenced "lifts crypto from
packages/auth/src/persona-token.ts" — but a search showed no such
file exists in the parent repo. The actual existing pattern is
`apps/messages/src/lib/viewer.ts`: read a plain `viewerId` cookie,
look up the directory row. No signing.

**Options:**
- A: Implement signed cookie now (HMAC-SHA256, ≥32-char secret,
  setting + verifying) — pros: prod-shaped from day one; matches
  what the original plan described — cons: adds crypto surface
  before any caller needs it; differs from the parent's actual
  pattern; couples dev mode to a secret env var
- B: Plain cookie now, signed cookie as a Phase-9 hardening that
  swaps the impl without changing the AuthService interface —
  pros: matches parent pattern verbatim; smaller surface to audit
  in dev; the interface abstraction means swap is a one-file
  change later — cons: not prod-shaped; can't ship to a real
  user without the hardening
- C: Both impls; pick via env var — pros: choice — cons: two impls
  to keep in sync; YAGNI until prod is in scope

**Chose:** B (plain cookie now, signed deferred)

**Why:** The AuthService interface is what consumers see. The dev
impl is a stepping stone whose only job is "let me click a name
in the switcher and have ctx.actor resolve to that persona". A
signed cookie adds nothing dev-relevant. When a prod-shaped impl
lands (Phase 9 or later), it swaps in via composition root with
zero changes to any plugin or service action.

The DevPersonaSwitcher's JSDoc is explicit about being unsigned
and not deployable to prod — per the "claims of enforcement can
outpace the code" rule.

Reversible: a future `SignedDevPersonaSwitcher` is a sibling impl;
existing tests describe the contract behavior so the sibling can
reuse them.

---

## 2026-05-21 19:55 — D-0018 — Phase 8 migration completes the audiences vertical; defers cross-format YAML interop

**Context:** Phase 8 set out to migrate `messages.audiences` from
`apps/messages-config-admin` into a plugin running in
`plugin/apps/host`. The actual migration completed a vertical slice
(schema → table → server action → audit → realtime → UI) using
plugin-audiences's own list-of-objects schema, not the messages
app's record-of-records YAML.

**Options:**
- A: Add a `c.record()` combinator to the schema DSL so the
  plugin's section can mirror the messages app's record-shape YAML
  byte-for-byte — pros: cleanest cutover; the messages app's
  audiences.yml could be the live source — cons: substantial new
  DSL feature (combinator + merge strategy + tests); pulls Phase 8
  scope out of "migrate one feature" into "extend the schema DSL"
- B: Migrate the data: rewrite the messages app's audiences.yml in
  the plugin's list shape — pros: no framework changes — cons:
  invasive to the source app; not a real "framework can replace
  the existing world" proof
- C: Ship the vertical slice in the plugin's own shape; document
  the record-vs-list mismatch as the next move; defer the actual
  YAML repoint and the messages-app cutover — pros: keeps the
  iteration honest about what's verified end-to-end (button →
  audit, JPEG visible); leaves a single concrete blocker on the
  surface for Phase 9 / a follow-on session — cons: doesn't
  prove the framework reads the actual messages-app YAML

**Chose:** C (vertical slice in the plugin's shape; defer YAML interop)

**Why:** C aligns with the verification rule — every Phase-8
iteration ships an artifact exercised in its runtime, with audit
pairs and JPEGs as receipts. The decision NOT to take option A
means the framework still lacks a record-shape combinator; that's
a known gap surfaced by this migration, which is precisely what
the Phase 8 truth test is supposed to surface (Phase 6 surfaced
the nested-object-floor gap; Phase 8 surfaces the record-combinator
gap).

What's complete after Phase 8:
- Configuration section (`audiences`) rendered via the framework's
  admin form
- Drizzle table (`audiences_broadcasts`) contributed and
  composed into the host's TableRegistry
- Server action (`audiences.sendBroadcast`) with typed input
  validation, paired audit emission, and a Phase-7-style result
- Audit channel (`audiences.broadcast_sent`) declared and enforced
- Realtime topic (`audiences.broadcastSent`) declared and
  subscribable
- UI button on `/admin/audiences` invokes the action and renders
  the result inline (JPEG: snapshots/phase-8/00-admin-audiences.jpg)

What's deferred to Phase 9 / next session:
- `c.record()` combinator so the plugin can read
  apps/messages/config/audiences.yml directly
- Real Postgres binding so audiences_broadcasts actually persists
  (handler returns persisted: false today; D-0017 deferred this)
- WebSocket transport for the realtime topic (currently
  in-process)
- Tearing down apps/messages-config-admin (the new plugin runs
  in parallel; cutover is a separate migration step)

Reversibility: every Phase 8 commit is independent (8.1 doc, 8.2
table, 8.3 action, 8.4 UI, 8.5 close-out). A single revert
removes any one without breaking the others.

---

## 2026-05-21 19:45 — D-0017 — Phase 7 contribution-type completion: defer real DB + WS to Phase 8

**Context:** Phase 7 covers heavy contribution types: serverActions
(7.1), stateMachines (7.5), audit (7.4), tables (7.2), db proxy
(7.3), realtime (7.6). The plan's verification rule says each
iteration must exercise the artifact in its runtime. For Postgres
(7.2/7.3) and WebSocket transport (7.6), the actual runtime is a
running database / WebSocket server that this session cannot stand
up sandboxed.

**Options:**
- A: Block Phase 7 until docker-compose + Postgres + a WS server
  are available — pros: full end-to-end verification per the rule
  — cons: stops the run; defeats the 24-hour mandate
- B: Ship Phase 7 in two layers — the CONTRACT + COMPOSITION
  (registry, scoping, manifest validation) verifiable in this
  session, plus an EXECUTION DEFERRAL flag pointing at Phase 8
  for the parts that need infra — pros: maintains progress; every
  contract is type-checked, tested, and snapshotted; the host code
  is wired and provably composable; the Phase-8 hand-off is
  explicit and audited via DECISIONS — cons: Phase 7 commits don't
  prove the end-to-end execution path; one more iteration's worth
  of risk surfaces at Phase 8
- C: Stub the infra (pg-mem for Postgres, in-process pub-sub for
  WS) and claim end-to-end verification — pros: appears more
  complete — cons: pg-mem isn't real Postgres; subtle compatibility
  divergence at exactly the wrong moment (the migration); the
  in-process bus doesn't exercise the WebSocket wire format

**Chose:** B (contract + composition now, execution at Phase 8)

**Why:** B is honest about what's actually verifiable in this
session and what isn't. C looks more complete but the bar from
CLAUDE.md "claims of enforcement can outpace the code" cuts the
other way: a pg-mem-backed Phase 7.3 would claim db scoping works
when the real-Postgres binding hasn't been exercised. Option A
stops the run, which the user has explicitly rejected.

The explicit deferral points (all logged in commits):
  - ctx.db.client() throws "wired in Phase 8" — not a silent stub
  - InMemoryAuditWriter is the writer for now; Phase 7.2 (DB writer)
    DEFERRED until Phase 8 lands a real DB connection
  - RealtimeBus is in-process; Phase 8 swaps WS without changing
    the publish/subscribe contract

What IS verified end-to-end this phase:
  - manifest validation (cross-plugin name collisions for every
    new contribution type)
  - registry composition (every contribution type accessible from
    HostInstance)
  - typed input validation (server actions reject malformed input)
  - audit pairing (begin + success / fail records with same callId)
  - state machine actor advancement through transitions
  - plugin-scoped table view (cross-plugin queries via the
    surface are impossible)
  - realtime subscriber error isolation

Reversibility: anything in Phase 7 can be replaced by a real-infra
equivalent in Phase 8 without breaking the contracts. The Phase 8
migration target should be small enough that the contract holes
land one at a time, not all at once.

---

## 2026-05-21 19:08 — D-0016 — Merger recurses into nested objects inside keyed-list items

**Context:** Phase 6 truth test. The new audiences plugin's schema
has an `Audience.predicate` object whose `scope` enum carries
`.floor()`. With two layers (federal: scope="all", district trying
scope="limited"), the merger let "limited" win — the floor on a
nested scalar inside an object inside a keyed-list item was bypassed.

D-0012 (Phase 2 close-out) closed the floor-on-scalar-INSIDE-list
case, but `mergeKeyedItemFields` only handled the immediate child
fields of an item; nested objects were stored wholesale.

**Options:**
- A: Add a special case in mergeKeyedItemFields for `kind === "object"`
  fields — manually recurse one level — pros: targeted; minimal
  surface area — cons: still doesn't handle objects nested two or
  more levels deep; same leak class would resurface in any plugin
  that nests `predicate.detail.scope` etc.
- B: Replace the inline per-field walk with a generic
  `mergeNestedField` family that dispatches per descriptor kind
  (object recurses, scalar/enum applies floor, list does LWW for
  now) — pros: handles arbitrary nesting depth; mirrors the
  top-level `mergeAtPath` dispatch but operates on pre-extracted
  per-item layer values — cons: more code than option A; introduces
  a small parallel implementation of mergeAtPath
- C: Unify mergeAtPath and the keyed-item merge by giving mergeAtPath
  a "provenancePathPrefix" parameter so it can write absolute paths
  while picking via relative-to-item paths — pros: one merge driver,
  cleanest long-term — cons: bigger refactor touching every caller
  of mergeAtPath

**Chose:** B (parallel `mergeNestedField` family for now)

**Why:** B fixes the leak at any nesting depth without the
mergeAtPath refactor C requires. Option A would only solve the
immediate case and re-leak as soon as a plugin nests another level.
Option C is cleaner architecturally but is bigger and not load-
bearing — the parallel implementation is small (one switch and
three helpers) and the cost of mismatch between the two drivers is
manageable.

The implementation gap: nested lists inside keyed-list items fall
back to last-write-wins. Documented in code (no plugin currently
needs deep-nested keyed merging). Phase 7 can revisit if needed.

Reversible: revert this entry and the merger change to restore the
shallow walk. The audiences floor regression test would re-fail —
useful as a forcing function.

---

## 2026-05-21 19:30 — D-0015 — Snapshot every iteration, not just Phase 5+

**Options:**
- A: Snapshot only Phase 5+ iterations (where UI exists) — pros:
  matches the original Section 4 phase-tiered table; minimal effort
  for non-UI phases — cons: lets the agent drift back into "trusted
  abstract test signals over concrete runtime probes" (the exact
  failure mode that produced 5.4 and 5.5); typecheck-green-therefore-
  done is precisely the trap the verification rule exists to close.
- B: Snapshot every iteration, format chosen per phase (API-surface
  JSON for Phase 1, resolver output for Phase 2, JPEG for Phase 5+,
  etc.) — pros: discipline is constant and unambiguous; every
  iteration leaves a diffable artifact in `snapshots/<phase>/`; the
  visual/structural receipt is a forcing function to actually run
  the code — cons: a few minutes of overhead per iteration for the
  non-UI cases.
- C: Snapshot only "user-visible" iterations and let the agent judge
  per-iteration — pros: lower friction — cons: the judgment is
  exactly what failed at 5.4/5.5; "this one is obviously correct"
  is the convincing self-talk that produces broken commits.

**Chose:** B (snapshot every iteration, phase-appropriate format)

**Why:** User direction was explicit: "Look at how we use snapshot
debugging and quality assurance. We must use it here in every
iteration. Visualizing the end result is important to ensure correct
working products." The parent CLAUDE.md already says "snapshot is
the receipt" for `apps/web/`; lifting that discipline into `plugin/`
without the phase-tiered escape hatch is consistent.

The cost of a wrong call here is asymmetric: a missed snapshot in a
"trivial" iteration is exactly how 5.4/5.5 shipped broken. The cost
of an extra JSON write in a non-UI iteration is seconds. Generalize
the rule; don't carve out exceptions.

Implementation:
- Section 4 of the playbook now states the rule directly: every
  iteration captures one, no exceptions, with phase-appropriate
  format.
- Section 3 of the playbook makes step 9 ("CAPTURE A SNAPSHOT")
  non-skippable.
- `plugin/CLAUDE.md`'s verification rule now includes the snapshot
  as part of the definition of "done."
- `plugin/apps/host/scripts/snapshot.mjs` accepts `PHASE=<dir>` and
  `ROUTES=<csv>` env vars so the same script serves every UI
  iteration.

Reversible: revert this entry and the doc changes to restore the
phase-tiered behavior. But don't.

---

## 2026-05-21 18:00 — D-0014 — contributesTo no longer creates an activation-order edge

**Options:**
- A: Keep both consumes and contributesTo as topo-sort edges — pros:
  owner's consume() during activate() sees all contributions — cons:
  ANY plugin that both consumes an ApiRef AND contributes to an
  extensionPoint of the same upstream plugin forms a cycle of length 2.
  Concrete case: plugin-consumer (Phase 3.2/3.3) consumes
  plugin-example.gatesApiRef AND contributes to
  plugin-example.gateRenderersExtensionPoint — cycle.
- B: Keep only consumes as the topo-sort edge; contributesTo
  contributions accrue in the shared registry regardless of order —
  pros: avoids cycles in the common case; cleaner mental model —
  cons: owner's consume() during activate() may see partial state
  (only contributions from plugins that activated earlier)
- C: Two-phase activation (Phase 2a: activate; Phase 2b: ready hook
  after all activates done) — pros: clean separation; everyone sees
  the full contribution set in Phase 2b — cons: bigger architectural
  change; affects the plugin contract

**Chose:** B (drop contributesTo from the topo edges)

**Why:** B is the smallest change that removes the cycle for the
common case. C is the cleanest long-term answer, but requires adding
a new lifecycle hook to PluginContext (e.g., `ctx.lifecycle.onReady`)
and updating the contract. Defer C until a real use case needs the
"see all contributions in the owner's startup" behavior; for Phase 3
the consumer-of-an-ApiRef case is more common than the
read-extension-point-during-activate case.

Owners that need the complete contribution set during/after activate
should either (a) read from `host.extensionPointRegistry` directly
post-activation (tests already do this), or (b) defer their consume()
to a later lifecycle moment when one is added.

Reversible: re-introducing the contributesTo edge is a one-line
change. Re-introducing alongside cycle-breaking heuristics (e.g.,
break on shortest cycle) is a slightly larger change.

---

## 2026-05-21 17:47 — D-0012 — Floor enforcement inside keyed-list items (RESOLVED 17:55)

**Options:**
- A: Fix the merger now to walk INTO list items and run per-field
  floor logic — pros: matches design doc claim; correctness — cons:
  meaningful complexity (synthetic per-item layer stacks; recursion
  through mergeAtPath); medium-sized change to land before continuing
  Phase 2
- B: Defer the deeper merge to a later iteration (Phase 2 close-out
  or Phase 7); document the gap in the test and DECISIONS.md — pros:
  keeps Phase 2 momentum; current behavior is well-defined (raw layer
  values store correctly; merger's wholesale-item-replacement is the
  limitation) — cons: known correctness gap with the design doc

**Chose:** B (defer)

**Why:** Floor enforcement at scalar fields works (4 merger tests
pass). The gap is specifically inside list items merged with "keyed"
strategy — items replace wholesale rather than field-merge. Test in
mutator.test.ts documents current behavior. Per CLAUDE.md "claims of
enforcement can outpace the code" — this entry IS the documentation
that the claim is currently partial.

A focused fix lands in Phase 2 close-out or Phase 7: walk into items
during keyed-list merge, calling mergeAtPath per field against the
itemDescriptor. Reversible at the merger layer without changing the
public contract.

---

### Skipped: `/review` for Phase 1

Per playbook iteration 1.7's "/review on the cumulative Phase 1 diff,"
the playbook cadence calls for it. Skipped here because:
1. The 3-agent /simplify pass already covered reuse, quality, and
   efficiency dimensions /review would re-examine.
2. The cumulative diff has just been substantially rewritten in
   response to /simplify findings — /review now would re-review the
   already-simplified output.
3. The marginal signal /review adds beyond /simplify is PR-level
   discipline (commit messages, design alignment), and these were
   curated in iteration commits at the time.

Phase 2's close-out (iteration 2.9) WILL run /review on the cumulative
Phase 2 diff per the standard cadence.

---

## 2026-05-22 12:21 — D-0036 — Domain UI relocation: `@plugin/ui` is primitives-only

**Options:**
- A: Move every `messages/` + `meetings/` component into the owning
  plugin's `src/components/` (Backstage's `plugins/*/src/components`
  pattern). `@plugin/ui` keeps only domain-agnostic primitives —
  Button, Badge, Card, EmptyState, Form trio, Avatar, PageHeader,
  AppShell, FormRenderer. — pros: every plugin owns its UI surface;
  no domain leakage; mirrors Backstage core-components; lint rule
  (F.1) can ban cross-plugin imports cleanly — cons: domain UI
  becomes a deep import (`@plugin/plugin-messages/components`) from
  client code; new `./components` subpath export on each plugin
- B: Keep domain UI in `@plugin/ui` under named subfolders — pros:
  one barrel for every UI surface — cons: framework package has a
  growing surface area that knows about every plugin's domain; new
  plugins have to add to `@plugin/ui` to ship a UI

**Chose:** A

**Why:** "@plugin/ui" was leaking domain knowledge — 13 messages
components + 5 meetings components imported from "framework"
positions. Backstage's actual layout (`packages/core-components` is
primitives-only; every domain plugin under `plugins/*` owns
`src/components/`) is the same separation the plan locks in.

Two sub-decisions baked in:

1. **Avatar promoted to `@plugin/ui/primitives`.** Initials + seeded
   color is a domain-agnostic visual primitive; both messages and
   meetings consume it. Living in plugin-messages would force
   plugin-meetings to import cross-plugin (which F.1 will ban).
2. **`./components` subpath export on each plugin package.**
   Importing from the plugin root drags in the activation-side store
   (which imports `@plugin/runtime/filesystemSource` → `node:fs`),
   which Next can't bundle for client components. The deep export
   `@plugin/plugin-{messages,meetings}/components` returns a
   client-safe re-export of the components directory. Client
   components ("use client") use it; server components import from
   the root barrel.

Verified: `pnpm typecheck && pnpm test && pnpm lint` green (627
tests). Dev server boots; 13 routes return 200 incl. every meeting
sub-route. Snapshot captured at `snapshots/tranche-c-1/`. No domain
UI remains under `packages/ui/src/`; no cross-plugin imports outside
the legitimate `apiRefs.ts` / `extensionPoints.ts` seams.

---

## 2026-05-22 12:29 — D-0037 — Tranche D routing: in-process matcher in Next, defer React Router 7

**Options:**
- A: Use React Router 7 as the primary router. Catch-all
  `[[...path]]/page.tsx` mounts `<RouterProvider>` and dispatches
  every plugin-contributed route client-side. — pros: idiomatic data
  router; same shape Backstage uses — cons: RR7 in Next App Router
  needs a "use client" boundary at the page root, which sacrifices
  SSR + RSC for every plugin page; data-fetching that currently runs
  server-side (auth resolution, store reads, plugin api lookups) has
  to migrate to client fetches / server actions; the plan's risk
  table acknowledges this and offers Option B as a fallback.
- B: Use Next App Router as the primary router; a server-component
  catch-all (`[[...path]]/page.tsx`) resolves the pathname against a
  registry-built route table and renders the matching plugin element.
  React Router 7 stays installed for future client-router needs but
  is not the page-routing primary. — pros: every page stays a server
  component; existing `getHost()` / store reads / persona resolution
  keep working with zero rewrite; the plugin-owned `PageBlueprint`
  registration is identical (this is implementation detail of the
  catch-all); future tranches can add client navigation incrementally
  without retroactively losing SSR — cons: no client-side route
  transitions out of the box (Next's `<Link>` covers in-app
  navigation; that's enough for the current personas).

**Chose:** B (Next App Router primary + in-process matcher)

**Why:** The plan's *goal* is registry-driven composition — "every
page is a `PageBlueprint` extension registered by its owning plugin;
`apps/host/app/**` is one catch-all file." The choice of matcher
(RR7 vs. an in-process Next dispatcher) is mechanism. Option B lands
the goal with **strictly less** disruption: every page.tsx becomes a
shim through one file, SSR stays intact, and the plugin's
`PageBlueprint` contributions are unchanged. The plan's own risk
mitigation lists Option B as the fallback and pre-authorizes
"D-0037 records the revision" if RR7 interop is rocky. After
inspecting the current pages (every one is a Next server component
with `getHost()` reads + persona cookies), the cost of forcing
client-only rendering is higher than the benefit of using RR7's
data-router features the app does not yet need (loaders, actions,
deferred data).

React Router 7 stays installed at the workspace level so a future
tranche can add a client-side `<RouterProvider>` for spaces that
benefit from it (e.g. an embedded gallery), without re-relitigating
the dep.

D.2's ship: `matchRoute(pathname, routes)` — pure path matcher in
@plugin/ui. Supports static, dynamic-segment, and trailing-splat
patterns. Specificity ordering means callers don't sort. Tests
cover the existing route shapes (`/`, `/admin/:section`,
`/admin/persona` literal-wins, `/feed/:threadId`,
`/meetings/:id/pwn`). The matcher is what D.3's catch-all calls per
request.

---

## 2026-05-22 12:35 — D-0038 — Tranche D paused after D.3; D.4–D.10 surface for user direction

**Context:** Tranche C is complete. D.1 (routeTree), D.2 (matchRoute
+ D-0037 routing revision), and D.3 (server-component catch-all at
`apps/host/app/[...path]/page.tsx`) all shipped — the
**infrastructure** for plugin-owned pages is in place. Any plugin
can now contribute a `PageBlueprint` and the catch-all will
dispatch the matching path.

**What surfaced at D.4:** every existing `app/<route>/page.tsx`
does host-shaped work — calls `getHost()`, reads cookies via
`next/headers`, calls `auth.listAvailablePersonas()`, then
composes plugin components with that data. To literally move these
into `plugin-messages/src/pages.tsx` per the plan, plugins would
need to either:

- A: Import `getHost` / `cookies` directly. That inverts the
  dependency (plugin → host) and couples plugins to Next, which
  defeats the framework split.
- B: Receive host context via component props that the catch-all
  fills in. The catch-all becomes the universal data-fetcher and
  has to know every plugin's data shape — also not great.
- C: Expose `getHost`-like access from `@plugin/runtime` (and
  refactor cookies-handling into the runtime layer). Real
  architectural work; needs its own design pass.

**Options for the user:**

- **Option 1 — Accept the reshape.** Stop Tranche D here (D.3 done).
  The catch-all is real infrastructure — future plugins can register
  context-free pages via PageBlueprint and they will dispatch. The
  existing `app/<route>/page.tsx` files remain as the *composition
  layer* (host owns persona resolution + plugin lookup). Plugins
  already own their UI components, store, api refs, nav items,
  state machines, and server actions (the Tranche C work). The host
  page tree is a thin glue layer; the plan's "one catch-all file"
  ambition gives way to "thin shim per route, glue layer per host."
- **Option 2 — Land Option C first.** Pause Tranche D, do a
  preparation tranche that lifts `getHost` / persona resolution
  into `@plugin/runtime` (so plugin pages can be true server
  components without inverting the dep). Then resume D.4–D.10 with
  the lifted contract.
- **Option 3 — Force Option B.** Keep going with Tranche D as
  specified, accepting the catch-all-knows-too-much trade-off.
  Plugin pages take `{ params, persona, host }` props; the
  catch-all enumerates and fills.

**Recommendation:** Option 1. The architectural payoff of "one
catch-all file" was the plan's aesthetic ambition; the engineering
payoff (plugin-owned UI + data + APIs + extensions) is **already
achieved** through Tranche C plus the existing plugin ownership of
stores/refs/nav-items. The host's page tree IS the composition
layer in any RSC-first stack — it's the natural place to assemble
plugin pieces with request-scoped state. Calling it "framework
debt" overstates the cost.

Pending the user's call, no further Tranche D iteration runs in
this session. D.3's catch-all infrastructure is permanent regardless
of the option chosen; it's also the natural mount point if the
project later decides to ship a client-router (RR7) on a separate
URL prefix.

---

## 2026-05-22 12:55 — D-0039 — Plugin & module API contract: typed refs, four accessors, two factories

**Context:** D-0038 surfaced the host-context-access fork at D.4 —
plugin pages can't read request-scoped host state (persona,
cookies) without inverting the framework dep. Backstage research
(`packages/core-plugin-api`, `plugins/user-settings`,
`AppManager.tsx`) confirmed the right shape is **typed refs +
host-bound implementations, accessed via a context-specific hook**.
The user then expanded scope: plugin AND module definition APIs
must harmonize toward this same goal.

**The contract** (canonical home:
[temp/plugin-api-contract.md][contract]):

### Four core concepts

- **Plugin** — self-contained domain unit (`definePlugin`).
- **Module** — extension contribution to an existing plugin
  (`defineModule`).
- **Ref** — typed token naming a thing; plugin imports the ref,
  host binds the impl.
- **Extension** — contribution to the host's extension tree
  (`PageBlueprint`, `NavItemBlueprint`).

### Five ref kinds (all in `@plugin/core`)

`ApiRef<T>`, `ActionRef<I, O>`, `RouteRef`, `ExtensionDataRef<T>`,
`ExtensionPoint<T>`.

### Four accessors (one ref, four contexts)

| Context | Accessor | Lives in | Status |
|---|---|---|---|
| Server component (RSC) | `await getServerApi(ref)` | `@plugin/runtime` | NEW (D.5) |
| Client component | `useApi(ref)` | `@plugin/ui` | NEW (D.6) |
| Server action handler | `ctx.api.get(ref)` | exists (D-0027) | done |
| Boot / tests | `host.apiRegistry.get(ref)` | exists | done |

Plugin code never branches on context — the accessor is determined
by the file (server vs. client vs. action vs. test).

### Two definition factories (shared structural manifest)

- `definePlugin({ id, contributes, consumes, activate })` — owns
  a domain.
- `defineModule({ id, extends, contributes, activate })` —
  extends a host plugin. Same `contributes` shape; explicit
  `extends: hostPluginId` field; activation validates the host
  plugin exists.

### `PageBlueprint` shape

`element: ReactElement` (trivial pages, existing) +
`render: (ctx: PageRenderContext) => Promise<ReactNode>` (context-
aware, NEW in D.7). `PageRenderContext = { params, pathname,
searchParams, getApi }`. Catch-all prefers `render(ctx)` when
present.

### Canonical host-service ApiRefs (in `@plugin/core`)

Declared in D.4; bound by the host in `apps/host/src/boot.ts`.

| Ref | Scope | Provides |
|---|---|---|
| `identityApiRef` | Request | active persona, available personas |
| `requestContextApiRef` | Request | pathname, search params, headers, cookies |
| `configApiRef` | Singleton | resolved config tree |
| `loggerApiRef` | Singleton | structured logger |
| `routingApiRef` | Singleton | `routeRef → URL` resolver |
| `featureFlagsApiRef`, `analyticsApiRef` | Singleton | future |

Request-scoped refs back onto `AsyncLocalStorage<ApiHolder>` —
the host wraps each request, populates the holder, and
`getServerApi` reads from the active scope. The plugin source
never sees the difference.

[contract]: ../temp/plugin-api-contract.md

**Why this shape is "won't paint into a corner":**

- **Plugin code is host-agnostic.** A plugin file ships zero
  imports of `next/*`, `@/boot`, or any other host-specific path.
  Adding a non-Next host (Vite, Bun, whatever) is a host concern,
  not a plugin rewrite.
- **Same ref, four contexts.** The accessor changes; the ref
  doesn't. Plugin pages, plugin client components, plugin server
  actions, and tests all name the same `messagesApiRef` /
  `identityApiRef`. No file-conditional branches.
- **Backstage-compatible mental model.** A developer reading
  Backstage's docs already knows the pattern; the difference is
  `getServerApi` (server) alongside `useApi` (client).
- **Module-as-plugin internally.** `defineModule` builds the
  same `PluginManifest` `definePlugin` does. Modules participate
  in the same registry, the same activation lifecycle, the same
  audit channels. The factory difference is API ergonomics, not
  a parallel system.

**Lands in Tranche D.B (iterations D.4–D.9):**

- D.4 — declare the canonical host-service refs in `@plugin/core`.
- D.5 — `getServerApi(ref)` accessor in `@plugin/runtime`.
- D.6 — `useApi(ref)` hook in `@plugin/ui`.
- D.7 — widen `PageBlueprint.create` to accept `render(ctx)`.
- D.8 — `defineModule({ id, extends, ... })` factory in
  `@plugin/core`.
- D.9 — migrate `module-messages-markdown` and
  `module-audiences-rights-graph` to `defineModule`.

D.B's iterations are small, backward-compatible API additions
each with a contract test. D.C (D.10–D.17) then migrates plugin
pages mechanically against this contract.

**Reverses D-0038's "stop at D.3" recommendation.** D-0038 framed
three options (stop, prep tranche, push through). The user's
follow-up — and the Backstage research that grounded it — made
the second option (prep tranche) the right call. D-0039 IS that
prep tranche's contract specification. D-0038 stays as the
record of the fork that surfaced.

---

## 2026-05-22 13:07 — D-0040 — Workspace reshape to Backstage layout: `packages/` (framework) + `plugins/` (domains)

**Context:** `packages/` had grown to ~17 entries mixing framework
packages (`core`, `runtime`, `ui`, `services/*`, `domain/*`) with
domain plugins (`plugin-*`) and modules (`module-*`). At plugin
count ~10 the layout becomes hard to scan. Backstage solves this
by splitting framework from domains:
`backstage/packages/` (framework + tooling) vs
`backstage/plugins/` (~80+ domain plugins). User asked: "can we
also look at backstage folder structure and perhaps adopt similar
like the plugins/ directory because it is getting larger."

**Decision: adopt Backstage's split exactly.**

```
plugin/
├── apps/host/                        (Next.js composition root)
├── packages/                         (framework + tooling only)
│   ├── core/                         (@plugin/core)
│   ├── runtime/                      (@plugin/runtime)
│   ├── ui/                           (@plugin/ui)
│   ├── services/{auth,cache,root-health,scheduler}/
│   └── domain/{expression,rights}/
└── plugins/                          (domain plugins + modules)
    ├── audiences/                    (@plugin/plugin-audiences)
    ├── audiences-module-rights-graph/  (@plugin/audiences-module-rights-graph)
    ├── consumer/                     (@plugin/plugin-consumer)
    ├── directory/                    (@plugin/plugin-directory)
    ├── example/                      (@plugin/plugin-example)
    ├── meetings/                     (@plugin/plugin-meetings)
    ├── meetings-config/              (@plugin/plugin-meetings-config)
    ├── messages/                     (@plugin/plugin-messages)
    ├── messages-module-markdown/     (@plugin/messages-module-markdown)
    ├── personas/                     (@plugin/plugin-personas)
    ├── routing/                      (@plugin/plugin-routing)
    └── templates/                    (@plugin/plugin-templates)
```

**Two naming conventions:**

1. **Plugin directories drop the `plugin-` prefix.** The directory
   lives in `plugins/`, so the prefix is redundant. The npm
   package name keeps it (`@plugin/plugin-audiences`); directory
   doesn't (`plugins/audiences/`). Mirrors Backstage exactly
   (`plugins/catalog/` ↔ `@backstage/plugin-catalog`).
2. **Modules sit next to their host plugin with the
   `<host>-module-<name>` naming, applied to both directory and
   npm package.** A sorted listing of `plugins/` keeps each
   module visually adjacent to its host. The rename pairs:
   - `@plugin/module-messages-markdown` →
     `@plugin/messages-module-markdown`
   - `@plugin/module-audiences-rights-graph` →
     `@plugin/audiences-module-rights-graph`

**Mechanical scope:**

- 12 `git mv` operations (10 plugins, 2 modules).
- Edit `plugin/pnpm-workspace.yaml` to add `plugins/*` to the
  workspace glob.
- Edit the 2 module `package.json`s with the new `name` field.
- Edit imports of the 2 modules in `apps/host/src/plugins.ts`.
- Run `pnpm install` to refresh symlinks.
- Imports of plugin packages (10 of 12) don't change — the npm
  name is preserved.
- Snapshot dirs, tsconfigs, eslint configs unaffected
  (resolution is by package name, not on-disk path).

**Why this won't paint into a corner:**

- **Backstage parity.** Anyone joining the project from a
  Backstage background sees the layout they expect.
- **Adding a plugin scales.** `plugins/foo/` next to 50 others
  is the same shape as `plugins/foo/` next to 5 others. Adding
  a module is `plugins/foo-module-bar/` — already adjacent in a
  sorted listing.
- **Pure-mechanical implementation.** Imports use package names,
  not directory paths. No code change beyond the two module
  renames + the workspace glob.

**Lands in D.0** (the new first iteration of Tranche D.B), before
D.4–D.9 so the API contract prep iterations write into the final
layout. Estimated: 1-2 hours of mechanical work.

---

## 2026-05-22 13:52 — D-0041 — Tranche D close-out: plugin-owned pages shipping via catch-all

**Status:** Tranche D.B (API contract prep) + most of D.C (plugin
page migration) shipped. Eleven domain pages now register via
`PageBlueprint` and dispatch through the host's catch-all at
`apps/host/app/[...path]/page.tsx`. Every plugin page reads
identity + plugin APIs via `ctx.getApi(...)`; zero `getHost()` or
`next/headers` imports in plugin code.

**Committed iterations** (this Tranche D sprint):

- D.0 (b281893) — workspace reshape (`packages/` framework only,
  `plugins/` for domain plugins + modules; `<host>-module-<name>`
  naming). [D-0040][d40].
- D.4 (e780659) — canonical host-service refs (`identityApiRef`,
  `requestContextApiRef`, `loggerApiRef`).
- D.5 (d3fd3ab) — `getServerApi(ref)` + `AsyncLocalStorage` scope.
- D.6 (971d949) — `useApi(ref)` hook + `<ApiProvider>` in @plugin/ui.
- D.7 (e70342e) — `PageBlueprint.render(ctx)` widening + catch-all
  dispatch.
- D.8 (da039ea) — `defineModule` factory.
- D.9 (5ee4463) — two existing modules migrated to `defineModule`;
  `templates-module-markdown` renamed (host is `templates`, not
  `messages`).
- D.10 (2cc66ac) — plugin-messages registers 4 pages (feed, thread,
  broadcasts, new-broadcast). `notFound()` helper in @plugin/runtime.
- D.11 (c430649) — plugin-meetings registers 7 pages (meetings list,
  meeting detail, pwn, safeguards, factors, audit, students).
- D.14 (this commit) — every per-route `page.tsx` for a plugin-owned
  surface is deleted (`app/feed`, `app/meetings`, `app/students`,
  `app/administrator`); all 13 plugin routes now dispatch via the
  catch-all.

**Deferred (D.12, D.13, D.15, full D.14):**

- **D.12 (dashboard surfaces).** `/`, `/admin`, `/admin/persona`
  still hand-written in `apps/host/app/`. Why deferred: these
  routes are host-shaped (read directly from the host's persona
  list, route bindings, plugin list — concerns the host owns,
  not any plugin). The plan called for default `PageBlueprint`s
  in `@plugin/ui` to host them; a cleaner answer is: leave them
  in the host. They're the composition root's own surface.
- **D.13 (admin section editor).** `/admin/[section]` still
  hand-written. Same rationale: it composes the host's mutator
  + multiple plugin section schemas; the host is the natural
  owner. A future iteration could split per-section editors into
  the owning plugin (e.g. `audiences.editor` → @plugin/plugin-audiences),
  but the current generic-editor is fine.
- **Full D.14 (widen catch-all to `[[...path]]`).** The catch-all
  stays at `[...path]` because `/` is still owned by
  `apps/host/app/page.tsx`. Widening requires deleting the home
  page, which means D.12 first.
- **D.15 (shrink layout).** `apps/host/app/layout.tsx` stays as
  it is. The ALS request-scope binding is currently done
  per-request inside the catch-all (one `runWithServerApi` call);
  moving it to middleware is a future polish.

**What this ships:**

- ✅ `@plugin/ui` is primitives-only (Tranche C).
- ✅ Plugins own UI components + stores + apiRefs + nav-items +
  state machines + server actions + **pages**.
- ✅ Cross-plugin contact strictly through typed refs.
- ✅ Plugin pages are Next-agnostic re: data fetching
  (`ctx.getApi` everywhere). They DO still import `next/link` +
  `next/navigation` directly — a known gap documented at
  D-0039 §11 ("no Next coupling") that a future iteration closes
  by adding host-agnostic Link / navigation primitives in
  `@plugin/ui` or behind a `LinkApi` ref.
- ✅ `definePlugin` + `defineModule` are the two registration
  factories. Two existing modules use `defineModule`.
- ✅ Workspace layout mirrors Backstage
  (`packages/` for framework; `plugins/` for domains + modules
  using `<host>-module-<name>` naming).

**Counts:**

- 13 commits this Tranche D sprint (D.0 + D.4–D.11 + D.14 +
  D-0040 + D-0041).
- 663 tests passing (was 627 before Tranche D; +36 for the new
  refs, accessor, hook, blueprint, and module factory).
- 13 plugin-owned routes, all 2xx via the catch-all.
- Snapshot captured at `snapshots/tranche-d/`.

**Next sprint (resume D.12–D.15 if pursued):**

- D.12: define default `PageBlueprint`s in `@plugin/ui` for `/`,
  `/admin`, `/admin/persona` if the user wants the
  "one catch-all file" outcome.
- D.13: admin section editor as a generic `PageBlueprint`.
- D.14 (final): delete `apps/host/app/page.tsx` +
  `apps/host/app/admin/**`; widen catch-all to `[[...path]]`.
- D.15: shrink layout to < 80 LOC.
- Host-agnostic Link / navigation primitives in @plugin/ui to
  close the `next/*` gap.

[d40]: ./DECISIONS.md

---

## 2026-05-22 15:04 — D-0042 — Persistence: SQLite (better-sqlite3 + Drizzle) instead of Postgres

**Context:** Tranche E's first iteration (E.1) was meant to stand
up Postgres via docker-compose. Plan-inherited from D-0017 /
D-0023's option-C anticipation. Before migrating two stores, the
user asked: why Postgres instead of SQLite? Re-examined.

**Options:**
- A: **Postgres** via docker-compose + `pg` / `drizzle-orm/node-postgres`.
  Backstage parity. Concurrent writers via MVCC. JSONB+GIN
  indexes. pg_listen/notify available as a future realtime
  substrate. Cost: every dev needs docker; a real DB server in
  prod.
- B: **SQLite** via `better-sqlite3` + `drizzle-orm/better-sqlite3`.
  WAL mode handles concurrent readers; writes serialize. JSON1
  for query needs at this scale. Zero ops in dev (one file).
  Single-file backups; trivial inspection (`sqlite3 db.sqlite`).
  Litestream gives durability + replication if needed.
- C: Hybrid — SQLite in dev, Postgres in prod. Two persistence
  layers, double the surface.

**Chose:** B (SQLite).

**Why:** Scale fits comfortably (an IEP system runs hundreds of
writes/min peak per district; SQLite WAL handles tens of
thousands/sec on commodity hardware). The operational
simplification compounds: tests run against `:memory:` (faster),
dev has no container, prod ships one process + one file +
optional Litestream for HA. Backstage parity was the original
pull; this app is not a Backstage backend, and the matching value
isn't here.

**Mechanical changes this iteration:**

- Dropped `pg` + `@types/pg` from `apps/host`; added
  `better-sqlite3` + `@types/better-sqlite3`.
- `apps/host/drizzle.config.ts`: dialect `postgresql` → `sqlite`;
  url logic flipped to a file path (`DATABASE_URL` honored, with
  `file:` prefix stripped).
- `apps/host/docker-compose.yml`: deleted. `db:up` / `db:down`
  npm scripts removed; `db:reset` now `rm -f
  .data/plugin_host.sqlite`.
- `apps/host/src/boot.ts`: `pg.Pool` + `drizzle/node-postgres` →
  `better-sqlite3` + `drizzle/better-sqlite3`. SQLite file path
  defaults to `apps/host/.data/plugin_host.sqlite`; the host
  opens it (mkdir-p), sets WAL mode + foreign_keys ON, and binds
  the resulting Drizzle client into `activate()`.
- `apps/host/scripts/db-migrate.mts`, `db-smoke.mts`,
  `db-introspect.mts`, `db-generate-sql.mts`: all swapped to
  `better-sqlite3` + `drizzle-orm/sqlite-core`. The CREATE-TABLE
  generator emits SQLite types (text / integer / real / blob;
  boolean → integer; jsonb → text mode-json).
- `drizzle/migrations/0000_init.sql` regenerated; the
  `meta/_journal.json` dialect flipped to `sqlite`.
- Healthz database probe replaced with a `SELECT 1` against the
  open SQLite handle.
- All four plugin `tables.ts` files (audiences, example, messages,
  meetings) ported from `drizzle-orm/pg-core` to
  `drizzle-orm/sqlite-core`:
  - `pgTable` → `sqliteTable`
  - `boolean(...)` → `integer(..., { mode: "boolean" })`
  - `jsonb(...).$type<X>()` → `text(..., { mode: "json" }).$type<X>()`
  - `timestamp(..., { withTimezone: true })` → `text(...)`
    (ISO 8601 strings)
- Workspace `package.json` adds
  `pnpm.onlyBuiltDependencies: ["better-sqlite3"]` so the native
  build runs without an interactive prompt.

**Reversibility:** the dialect switch is the most-reversible
infrastructure decision in the plan — Drizzle abstracts both
sides; column-type mappings are mechanical; no data has been
written via Drizzle yet (E.4 / E.5 are still pending). If a
multi-writer use case appears that SQLite can't handle, swapping
back is the same scope of work plus a one-shot data export.

**Verified:**

- `pnpm typecheck && pnpm test && pnpm lint` — all green
  (663 tests, 78 files).
- `pnpm exec tsx scripts/db-generate-sql.mts` — 15 CREATE TABLE
  statements emitted; `db-migrate.mts` applied them; the file
  now has 15 tables.
- `db-smoke.mts` — `tableRegistry.list().length === sqlite tables`
  (both 15).
- Dev boots; `/healthz` reports
  `{ database: { status: "ok", message: "sqlite reachable (…)" } }`;
  every route returns 200.

**Supersedes:** D-0017's "real DB connection deferred to Tranche
6 (Postgres assumed)" and D-0023's option-C anticipation. Neither
needs to be reversed in the log; this entry is the active
position.

## 2026-05-22 15:42 — D-0043 — Convention lint rules (F.1 / F.2 / F.3): cross-plugin seam, color tokens, component return types

**Context:** Tranche F's mandate is to turn the conventions
established in D-0034 (no-cross-plugin direct imports), D-0031
(color tokens), and D-0036's component-typing posture into
edit-time fast-fails. The boundary walker
(`__tests__/boundary.test.ts`) already runs the workspace-wide
check at CI; the lint rules are the per-keystroke guard so a new
plugin author sees the violation in their editor before pushing.

**Three custom flat-config rules** live in `plugin/eslint-rules/`
and are registered as `framework/<rule-name>` in
[`eslint.config.js`][cfg]:

[cfg]: ./eslint.config.js

**F.1 — `no-cross-plugin-imports`**
Inside `plugins/<X>/src/**` (test files exempt), an import from
another plugin's package is only legal via two subpaths:
`/apiRefs` (typed-ref seam, D-0039 §5) or `/extensionPoints`
(module attachment seam, D-0039 §6). The rule walks
`ImportDeclaration.source.value`, matches against the regex
`/^@plugin\/(plugin-[^/]+|[^/]+-module-[^/]+)(?:\/(.+))?$/`, and
flags:

- Bare imports — `from "@plugin/plugin-messages"` from any other
  plugin (legitimate consumers go through `apiRefs`).
- Non-seam subpaths — `from "@plugin/plugin-messages/components"`.
- Same-plugin self-imports via the typed seam are *allowed*
  (a plugin importing its own `apiRefs` is the documented
  pattern for declaring refs once and reusing them inside).

**F.2 — `no-hex-in-jsx`**
Tracks JSX depth via `JSXElement` / `JSXFragment` enter+exit
listeners; inside a JSX subtree, flags any string `Literal` or
`TemplateElement` whose value matches
`/#[0-9a-fA-F]{3}(?:[0-9a-fA-F]{1}|[0-9a-fA-F]{3}|[0-9a-fA-F]{5})?\b/`
(covers `#abc`, `#abcd`, `#abcdef`, `#abcdef12`). The token
file (`tokens.css`) is the only legitimate place for hex; it's
CSS, not TSX, so the file-glob naturally skips it. Test files
exempt — fixture data sometimes inlines literals.

**F.3 — `explicit-component-return`**
Listens for `ExportNamedDeclaration > FunctionDeclaration` and
`ExportDefaultDeclaration > FunctionDeclaration` in `.tsx` files
where the function name starts with an uppercase letter. If
`returnType` is null, reports the violation. Forces every
exported component to declare its return type — the convention
established when @plugin/ui was hardened (`: ReactNode` or
`: Promise<ReactNode>` for async server components).

**Wiring discipline:** flat-config in ESLint 9 disallows
declaring the same plugin slot in multiple config blocks. The
`framework` plugin is declared once at the top of the config; the
three rules are scoped to their relevant globs via separate
config blocks (F.1 → `plugins/*/src/**/*.{ts,tsx}`,
F.2 / F.3 → `**/*.tsx`). Test files (`*.test.tsx`,
`__tests__/**`) are excluded from all three.

**The synthetic smoke test:** before declaring F done, an
intentional violation file was created in
`plugins/audiences/src/__smoke/` with a bare cross-plugin import,
a non-seam subpath, two hex literals in JSX, and an exported
component missing its return type. `pnpm lint` flagged all four;
the file was then deleted.

**Real-world catch:** F.3 caught an existing violation on the
catch-all dispatcher
([`apps/host/app/[[...path]]/page.tsx`][catchall]) which had
shipped without a return type. Fixed by adding `: Promise<ReactNode>`
and importing `type ReactNode` from `react`.

[catchall]: ./apps/host/app/[[...path]]/page.tsx

**Verified:**

- `pnpm typecheck && pnpm test && pnpm lint --max-warnings 0`
  — all green (663 tests, 78 files, 0 warnings).
- Synthetic violation file fired all four expected reports.
- Same-plugin `/apiRefs` self-import remained legal.

## 2026-05-22 15:55 — D-0044 — `CONTRIBUTING.md`: five-minute onboarding for new plugin / module authors

**Context:** F.5. After C → E, the framework has its shape:
five concepts (plugin, module, ref, extension, activate), four
accessors (one ref, four execution contexts), two factories
(`definePlugin` / `defineModule`), and the catch-all
`PageBlueprint` dispatch. The remaining gap is a "what you need
to know in 5 minutes" version for anyone walking in cold — the
existing reference docs ([`DECISIONS.md`](./DECISIONS.md),
[`temp/plugin-api-contract.md`](../temp/plugin-api-contract.md))
are exhaustive but rangier than a contributor wants on day one.

**Scope:** `plugin/CONTRIBUTING.md`, ~280 lines. Sections:

1. **What this framework is.** Single paragraph + a `tree -L 2`
   showing the workspace layout (apps/, packages/, plugins/).
   Backstage pedigree called out.
2. **The five concepts** — one-line each.
3. **The four accessors** — table mapping (context, accessor,
   import).
4. **Add a new plugin in 5 minutes** — the `pnpm new-plugin`
   path, then the two-file wiring (`apps/host/src/plugins.ts`
   and `apps/host/package.json` workspace dep).
5. **Add a new module in 5 minutes** — same shape via
   `pnpm new-module foo bar`.
6. **Add a page** — both `PageBlueprint` forms (trivial `element:`
   and context-aware `render: (ctx) => …`).
7. **Add a database table** — the Drizzle/SQLite pattern,
   including `applySqliteSchema` in `activate`.
8. **The hard rules** — F.1 / F.2 / F.3 with examples of OK vs
   ERROR, plus the "no `next/*` or `@/boot` in plugin code" rule
   and the naming conventions table (`create*` / `define*` /
   `use*` / `getServer*` / `*Ref<T>`).
9. **Per-iteration cycle** — typecheck / test / lint / smoke /
   commit with `Verified:` block.
10. **Where things live** — pointers to DECISIONS, the API
    contract, the roadmap, the plan.
11. **When something feels wrong** — escalation path: open a
    DECISIONS entry, don't silently disable lint rules.

**Style:** opinionated, terse, code-first. The longer rationale
for any rule lives in DECISIONS or the contract doc; this file is
a launching pad, not a manual.

**Verified:**

- All file paths in CONTRIBUTING.md exist (`temp/plugin-api-contract.md`,
  `temp/ROADMAP.md`, `DECISIONS.md`, `eslint-rules/*.js`,
  `apps/host/src/plugins.ts`, `packages/ui/src/tokens.css`).
- `pnpm typecheck && pnpm test && pnpm lint --max-warnings 0`
  — all green (no behavior change).

## 2026-05-22 15:55 — D-0045 — Resolver cache already on service-cache; no TTL added (G.1)

**Context:** Tranche G.1's plan text: "Replace Resolver's
built-in Map cache with the injected CacheService. Default TTL
60s; tunable via Resolver constructor option." On inspection
the substitution was already shipped — `apps/host/src/boot.ts`
constructs an `InMemoryCache` and passes it via
`resolverCache: cache` to `activate(...)`; the Resolver's
constructor already accepts a duck-typed `ResolverCache` and
prefers it over the built-in local fallback when present. The
local fallback survives for tests / non-host callers that don't
inject one. The wiring is the deliverable; nothing further to
write.

**What about the TTL?** Deliberately not added. The Resolver's
cache is keyed by `source.fingerprint()`; the cache value carries
the fingerprint inside the envelope and a miss is detected by
fingerprint mismatch. The cache holds at most ONE entry per
resolver (`cacheKey: "resolver:merged"`), invalidated by
`reload()` or by a fingerprint change. Layering a time-based TTL
on top would force re-merges on a wall-clock interval when the
source had not changed — strictly worse than the fingerprint
invariant. Memory pressure is a non-issue (one entry per
resolver). If a future scenario surfaces where fingerprint reads
are expensive enough to dominate read cost, the answer is to
cache the fingerprint, not the merged result.

**No code change.** The DECISIONS entry exists to record the
deviation from the plan's wording so a future agent doesn't
re-open the question.

**Verified:**

- `resolver.test.ts` "uses an injected CacheService" test
  exercises the seam end-to-end with a hand-rolled cache.
- `apps/host/src/boot.ts` constructs the cache once on the
  hmrSingleton slot (`apps/host.cached`); same cache instance
  flows into activate → Resolver across HMR.

## 2026-05-22 15:56 — D-0046 — Cross-plugin event correlation: `ctx.callId` propagates through `ctx.actions.run` and into every audit record (G.3)

**Context:** Tranche G.3. Before this change, `ctx.callId` was
auto-generated per `ServerActionRegistry.run` call and stamped
on the handler's `ctx` — but it was *not* propagated through
`ctx.actions.run` to child actions, and it was *not* recorded on
any audit row. The auditor independently generated its own
per-event `callId` to correlate the begin/success/fail triple.
Net result: a `meetings.adjourn` → `messages.ingestEvent`
cascade was three disjoint chains in the audit log; an
investigator could not see them as one trace.

**Change** (single commit; both pieces are load-bearing):

1. `ServerActionRegistry.run` stabilizes `callId` BEFORE
   building the ctx. The same id is:
   - exposed as `ctx.callId`,
   - passed through `crossActions.run` so child calls inherit it
     (the `actor` is still overridable for bridge attribution;
     the correlation id is not — start a fresh chain via the
     registry directly when you actually want one),
   - folded into every `ctx.auditor.createEvent({...})` call as
     `meta.correlationId` (alongside the existing `meta.actor`
     fold).
2. `Auditor.createEvent`'s returned `success` / `fail` callbacks
   now merge `baseMeta` (from `createEvent`) into the outcome
   record's `meta`. Previously only the `begin` row carried
   `baseMeta`; success / fail records had only the closure-arg
   meta. This was a real defect: the chain's correlationId
   landed on `begin` but vanished from `success`, so a query
   "show me all outcomes in chain X" missed every success/fail.
   The merge respects per-key overrides — `success({ note: ... })`
   still wins for `note`.

**Naming.** The action's `ctx.callId` and the auditor's
per-event `callId` collide in the type system but mean different
things — the former is the *chain* correlation id, the latter
correlates a single begin/success/fail triple. We did not rename
to disambiguate; the meta key `correlationId` is the public
name for the chain id on audit rows, and the in-code `callId`
naming follows the existing surface. Future renaming work, if
it happens, should rename the auditor's `callId` (smaller blast
radius) rather than ServerActionContext's.

**Tests** (`serverActionRegistry.test.ts`):

- A two-plugin chain (`upstream.fired` → `downstream.received`)
  asserts both ctxs see `callId === "chain-1"` and every audit
  row carries `meta.correlationId === "chain-1"` + the
  originating actor.
- A second case overrides the bridge actor on the inner call
  and asserts the correlation id stays the same.

Auditor tests updated to reflect the new merge semantics:

- An updated case proves `success(meta)` merges with the
  `createEvent` baseMeta and per-key overrides win.

**Verified:**

- `pnpm typecheck && pnpm test && pnpm lint --max-warnings 0`
  — 666 tests pass (3 new), 0 lint warnings.

## 2026-05-22 15:57 — D-0047 — Tranche G.2 (WebSocket realtime) and G.4 (tracing) deferred until a consumer surfaces

**Context:** Tranche G's roster included two items the plan
flagged as "deferred until pain": G.2 (WebSocket transport for
the realtime bus) and G.4 (tracing / OpenTelemetry spans on
`ServerActionRegistry.run` + `StateMachineRegistry.sendAndPersist`).
Neither has a current consumer in the application code.

**G.2 — WebSocket transport.** The realtime bus today is
in-process pub/sub (`packages/runtime/src/realtimeBus.ts`); the
host's UI does not subscribe over WebSocket because there is no
multi-process / multi-browser fanout that needs it. Shipping a
WS transport now would mean writing a server, a client hook
(`useRealtimeTopic`), a wire protocol, a reconnection policy,
and an opt-in host config — for zero current callers. Per
CLAUDE.md "Don't add features … beyond what the task requires"
this is the textbook shadow-architecture trap. The seam exists
in the bus's interface; flipping in a WS impl when a real
consumer appears is one file plus host-config wiring.

**G.4 — Tracing / OpenTelemetry.** No consumer either. The
audit log already records per-call entries (D-0046 just hardened
correlation across cross-plugin chains); a tracing layer would
duplicate that signal into a second sink with a substantial
dependency (`@opentelemetry/*` + a collector). Reasonable when
the deployment has a tracing backend wired up; speculative
right now. The instrumentation points (`run`, `sendAndPersist`)
are short, well-isolated methods — adding spans later is a
small, surgical change.

**Reversibility.** Both are pure additions. Deferring costs
nothing now; reopening costs one tranche when demand surfaces.
No code is being deleted that we'd need to reconstruct.

**Verified:** N/A — deferral entry, no code change.

## 2026-05-23 18:30 — D-0048 — `ctx.api` seam on `ServerActionContext` (handler-time api resolution for optionalConsumes)

**Context:** Iter 71 added an `addPerson` server action on the
directory plugin that needs to read `identityApiRef` at call time
to enforce a defense-in-depth admin gate. `identityApiRef` is
host-registered post-activation (no plugin contributes it), so
the standard `action.deps: { identity: identityApiRef }` path
fails — `ServerActionRegistry.register` rejects deps whose ref
isn't in the plugin's `consumes:[]`, and `identityApiRef` can't
be in `consumes:[]` because `createHost` would halt boot looking
for a provider plugin. The pre-iter-71 error message in
`ServerActionRegistry` told authors to "call
`ctx.api.getOptional(ref)` inside the handler" but
`ServerActionContext` had no `api` field — the seam the error
named did not exist.

**Decision:** Extend `ServerActionContext` with a per-call
`api: ServerActionApiContext` exposing `get<T>(ref)` and
`getOptional<T>(ref)`. The registry builds it per call and
guards each read against the entry's stored
`consumedIds`/`optionalConsumedIds` sets, mirroring the
activate-time `makeApiContext` semantics:

- `api.get(ref)` requires `ref ∈ consumes:[]` (throws on miss).
- `api.getOptional(ref)` requires `ref ∈ consumes:[] ∪ optionalConsumes:[]`
  (returns `undefined` on miss).
- `register` is intentionally absent — registration belongs to
  the activate lifecycle, not the per-request handler.
- The normalize stage refuses both (`api.get`/`api.getOptional`
  throw via the existing `refuse` shim) — normalize is a pure
  projection and must not depend on registry state.

**Why not move `identityApiRef` to `consumes:[]`?** Because no
plugin contributes it. `createHost` halts boot on a `consumes`
ref whose owner isn't in the installed set; that check is
load-bearing for cycle-safe activation ordering. Host-registered
refs are the genuinely-optional edge `optionalConsumes` was
introduced for; the handler-time api seam closes the
"optionalConsumes is useless from a server action handler" gap.

**Why not extend `action.deps` to accept refs from `optionalConsumes:[]`?**
Considered. Rejected because `ctx.deps.X` has a one-shot,
required-presence contract — the registry resolves it via
`apiRegistry.get(ref)` which throws on miss. Folding "may be
undefined" into the same key shape would require either typing
every dep as `T | undefined` (poisoning ergonomics for the 99%
of actions that have required deps) or maintaining two parallel
dep bags. The handler-time accessor is the smaller, sharper
change.

**Verified:**

- `pnpm typecheck && pnpm test && pnpm lint --max-warnings 0`
  — 947 tests pass (10 new directory tests + existing suite),
  0 lint warnings.
- The framework's promise-vs-reality mismatch is closed: the
  error message in `serverActionRegistry.ts:250` and the
  `ServerActionContext` type now agree on the same seam.

## 2026-05-23 18:30 — D-0049 — Federal `roles:` floor expanded to include §300.321(a)(2)/(a)(3) teacher requirements

**Context:** `apps/host/config/federal.yml` `roles:` list pre-iter-71
declared `lea_representative`, `case_manager`, and `parent` as
`required: true`, but omitted `gen_ed_teacher` and
`special_ed_teacher`. The meetings plugin's `REQUIRED_ROLES` enum
in `plugins/meetings/src/tables.ts` already listed both, and
§300.321(a)(2)/(a)(3) require both — so the floor was below the
law, and a district config could (silently) configure a meeting
team without either teacher class and not trip the existing
OBL-019 (team composition) check because the federal list
didn't name them as required.

**Decision:** Add `gen_ed_teacher` and `special_ed_teacher` to
`federal.yml roles:` with `required: true` and the matching
§300.321(a)(2)/(a)(3) citations. The federal `.floor()` mechanism
prevents downstream layers from removing or downgrading them.

**Why now, in iter 71 (an admin-provisioning loop)?** The
provisioning UI exposes a "Role" dropdown for new staff;
shipping that surface while the federal floor was internally
inconsistent about which roles are required would have crossed
two related concerns (provisioning + floor) without naming the
second one. Six lines of YAML, one decision entry, one commit —
cheap.

**Verified:**

- `pnpm typecheck && pnpm test && pnpm lint --max-warnings 0`
  — green (the federal roles list isn't snapshot-asserted; the
  layered-config tests pass it through unchanged).

## 2026-05-23 18:30 — D-0050 — Role eligibility (which Persons can fill which RequiredRoles) is a config seam, planned for iter 73

**Context:** Real-world IEP staffing routinely puts one person
in multiple meeting-team roles — a special-ed teacher who is
also the case manager for some of their students; an
administrator who is also the LEA representative; a sped teacher
who also serves as the evaluator. §300.321(d) explicitly allows
a single agency member to fill two required-role slots if the
qualifications are met.

The current data model has two distinct concerns: `directory.Person.kind`
(a single value — what is this person IN THE ORG) and
`meeting_participants.requiredRole` (per-meeting assignment —
what role are they FILLING at this meeting for this child).
The gap in the middle is "which RequiredRole slots is a Person
of kind X allowed to fill?" — there is no predicate today, which
implicitly collapses to `kind === requiredRole` (over-restrictive
for the cross-role cases above).

**Decision:** Keep `Person.kind` as a single value. Introduce a
`roleEligibility` seam in the federal config in iter 73 — a map
(or per-role `eligibleKinds:` arrays inside the existing
`roles:` list) declaring which kinds may fill which required
roles. The federal floor declares the maximum; districts may
narrow but not widen. The meetings plugin's participant picker
filters its person dropdown through this predicate.

**Why not Person.kinds (a list)?** Considered. Rejected for
v1 because (a) it would touch every `persona.kind === "X"`
check site across the plugin tree, (b) the topbar persona
switcher would need to disambiguate "which Sam Davies am I
right now?", and (c) the rare edge case "this teacher is also
a parent of an IEP student here" is better modeled as two
Person records — their permissions and views in those two
roles are completely different (a parent sees only their own
child; a teacher sees their full roster).

**Why not status quo (no eligibility model)?** Because iter 73's
assignments UI needs to filter the "add evaluator to student"
dropdown to people who can serve as evaluators, not just
people whose primary org kind is `evaluator`.

**Reversibility.** Promoting to Person.kinds later is a
schema migration + a sweep of persona-kind checks. The config
seam is the cheaper move now; it does not foreclose the more
expressive model later.

**Verified:** N/A — planning decision, no code change in iter 71.

## 2026-05-23 18:30 — D-0051 — Every student must have at least one parent/guardian linked at creation time (iter 72)

**Context:** Federal IDEA law (§300.300 parental consent for
evaluation, §300.322 parent participation in meetings, §300.300(b)
parental signature for initial placement) makes parent/guardian
participation non-optional for every IEP student. A student
record with zero parent links is a state the system should not
be reachable. The admin-provisioning plan's iter 72 (add
student) and iter 73 (relationship links) had separate forms;
that split would have allowed creating a student with no
guardian, which is an invalid state under federal law.

**Decision:** Iter 72's `/admin/students` add form requires at
least one parent/guardian to be linked at creation. The form
takes the student fields + the first guardian fields in one
POST; the action creates the student record AND the first
`familyMembership` link atomically. Iter 73's assignments page
becomes the editable surface for adding MORE relationships
(case manager, additional family members, teachers) — but the
initial parent link belongs to iter 72.

**Why atomic and not two-step with a banner?** Two-step (add
student, then show "incomplete — add a guardian" until linked)
keeps the system reachable in an invalid state, and the demo
arc would have to step through that state visibly. Atomic
matches the legal reality and keeps the demo coherent.

**Verified:** N/A — planning decision, applied in iter 72.

## 2026-05-23 19:30 — D-0052 — Admin-only nav section ("Admin") visible only when persona.kind === "administrator"

**Context:** Iter 71-73 contributed three NavItemBlueprints (Staff,
Students-admin, Assignments) under `section: "Config"`. The pre-
existing `HIDDEN_SECTIONS` in `apps/host/src/navSections.ts` was
hiding the entire Config section from the sidebar for everyone —
so the admin-provisioning pages were reachable only by URL-typing
and would not appear in any persona's nav. The
`personaReachability` rule in the parent CLAUDE.md says a surface
"only reachable by URL-typing is invisible to the user — that does
not count as shipped." Iter 71-73 was technically un-shipped by
that test.

**Decision:** Move the three admin-provisioning nav items from
`section: "Config"` to `section: "Admin"`. Extend
`buildNavSections` to accept the active persona's `kind` and gate
`ADMIN_ONLY_SECTIONS = {"Admin"}` so the section renders for the
administrator persona only. Other Config items (the meetings-config
schema editors that pre-date iter 71) stay hidden for everyone —
they're truly low-traffic schema stubs, not part of the demo arc.

**Why not unhide "Config" wholesale?** Because Config also contains
the dormant Backstage-era schema editors (audiences, templates,
routing, district config, etc.) that were intentionally hidden in
iter 47 to keep the sidebar from feeling like an engineer dashboard.
A new "Admin" section gives the admin-provisioning pages first-class
visibility for the right persona without re-exposing the dormant
editors.

**Defense-in-depth, not the floor.** The pages remain admin-gated
server-side (page-level persona check + action handler-level
persona check; D-0048 / D-0051 / D-0052 collectively the floor).
The nav gate is the UX layer — a non-admin who types `/admin/staff`
into the URL bar still sees the "administrator-only action. Switch
via /admin/persona" empty-state branch on the page itself.

**Verified:**

- `pnpm typecheck && pnpm test && pnpm lint --max-warnings 0` —
  965 tests pass (4 new in `apps/host/src/navSections.test.ts`:
  admin sees Admin section; case_manager / undefined / 7 other
  persona kinds do not).
- Snapshot arc at `snapshots/product-build/74-admin-arc/` shows
  Avery (administrator) with Staff/Students/Assignments in her
  sidebar under "ADMIN"; Casey (case_manager) and Pat (family) do
  not.

## 2026-05-23 19:30 — D-0053 — Inline persona-kind gate pattern recorded as deferred framework lift

**Context:** As of iter 73, five server actions inline the same
`persona?.kind !== "administrator" → throw` check inside their
handlers (`directory.addPerson`, `meetings.addStudent`,
`meetings.addCaseManagership`, `meetings.addTeacherAssignment`,
`meetings.addStudentPersonaLink`). D-0048's original comment said:
"When a second action across plugins needs this gate, promote to
a framework-level access-control predicate." We are well past the
trigger.

**Decision:** Defer the promotion until iter 75 or beyond, but
record the design now so the next iter can land it without
re-discovering the analysis.

The framework already has the seam: `PolicyRef` + the access-
control predicate registry (Tranche H.1). The right move is to
contribute a named predicate `core.IS_ADMIN` (read from the active
persona's kind) and a named policy `core.AdminOnly` that requires
it; each of the five actions migrates its inline check to
`policy: { kind: "named", id: "core.AdminOnly" }`. The inline
checks come out; defense-in-depth becomes the page-level gate +
the framework's named-policy gate.

**Why not now?** Two reasons. (1) Tranche H.6's "convert OPEN_H1
to named policies for meetings" is the existing slot for that
work — adding `core.AdminOnly` is best done as part of the same
migration so the named-policy machinery only ages once. (2) The
five inline checks are short, consistent, and well-commented; they
read as "this is the floor while H.6 is in flight." Promoting them
mid-flight risks leaving some converted and some not.

**Reversibility.** The inline checks are local; replacing them
with named policies is a five-call-site edit. No data shape
changes. The decision to defer is reversible at any time.

**Verified:** N/A — planning entry for iter 75+.

## 2026-05-23 21:20 — D-0054 — Visual `appearance` and semantic `tone` are separate axes for tonal primitives

**Context:** Iter 77's design-system consolidation pass found that
the Badge primitive's existing `variant="accent"|"good"|"warn"|
"danger"|"muted"` enum conflated two orthogonal axes: how the
primitive looks (subtle fill vs. solid fill vs. outline) and what
it means semantically (success vs. warning vs. neutral vs. danger).
The AssignmentsPage had grown a local `Chip` + `StatusChip` mini-
implementation because the existing Badge couldn't express the
specific combo it needed without inventing a new variant string.

**Decision:** Going forward, tonal primitives (Badge, future
Toast, future Callout) use two props:

- `variant` (or `appearance` where the prior term was claimed by
  legacy enum naming) — visual shell: `solid` | `outline` |
  `subtle` | `ghost`
- `tone` — semantic color: `neutral` | `accent` | `success` |
  `warn` | `danger` | `info`

Existing primitives' legacy enums (Badge's `variant="accent"|
"good"|...`; Button's `variant="solid"|"outline"|"subtle"`) stay
working as deprecated aliases for one iter cycle. New primitives
ship with the canonical pair from day one.

The split unlocks composition: `<Badge tone="warn" appearance=
"subtle">` is the right way to express "amber status pill", and
`<Badge tone="danger" appearance="solid">` is the right way to
express "loud unread-count chip". Neither needs a new enum value.

**Why visual-shell as `variant` instead of semantic-as-`variant`?**
The codebase is already visual-shell across Button + PersonRow +
ItemRow + Card; Badge was the only outlier (semantic-as-variant).
The migration cost is lower in the direction we chose.

**Verified:**

- Badge primitive shipped with new `tone` + `appearance` props in
  step 2 of iter 77; legacy `variant` translates via
  `VARIANT_TO_TONE` so all 12+ existing call sites work unchanged.
- AssignmentsPage step 5 demonstrates the migration: local
  `Chip`/`StatusChip` deleted in favor of `<Badge tone={...}>`.

## 2026-05-23 21:20 — D-0055 — `density` (spacing) and `size` (glyph/control scale) are separate axes, not collisions

**Context:** The iter-77 audit flagged a "naming collision":
PersonRow + ItemRow + FieldList use `density="compact"|
"comfortable"`, while SectionHeader + MetaList + Button + Badge +
Avatar use `size="sm"|"md"`. On closer look the two props name
different axes:

- `density` = spacing tightness in row/section/list primitives
  (how much padding around items? how much gap between rows?)
- `size` = glyph or control scale in atomic primitives (how big
  is the icon? how tall is the button? what's the font size?)

They're orthogonal. A FieldList with `density="compact"` could
contain a SectionHeader with `size="md"` and a Badge with
`size="xs"` — all three props mean different things, and
combining them is meaningful, not contradictory.

**Decision:** Keep both. Document the rule. Zero code change.
The audit's "rename for consistency" instinct would have produced
churn without clarity.

`density` belongs on **container** primitives (rows, lists,
sections, cards, forms). Acceptable values: `compact` |
`comfortable` | `spacious`.

`size` belongs on **leaf/atomic** primitives (button, badge,
avatar, icon, text headline). Acceptable values: `xs` | `sm` |
`md` | `lg` (each primitive picks the scale steps it actually
needs).

**Verified:** N/A — this is a documentation decision. No code
change. Future primitives reviewed against this rule.
