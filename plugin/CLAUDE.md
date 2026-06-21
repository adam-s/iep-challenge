# plugin/ — operating instructions for the coding agent

These instructions apply to any agent working inside `plugin/`. They
take precedence over the parent repo's CLAUDE.md for work in this
subtree. They were written after a real failure where two iterations
were committed claiming completion while the artifact was broken at
runtime.

---

## ⛔ The verification rule (non-negotiable)

> **An iteration is not done until you have run the artifact in its
> actual runtime, observed a measurable success criterion, AND
> captured a snapshot of the result.**

Typecheck verifies code shape. Unit tests verify code behavior in
isolation. Neither verifies the feature as deployed. **Iteration
commits are honest claims; if you commit before running, you are
lying in the git history.**

The snapshot is the receipt. Per the parent
[CLAUDE.md](../CLAUDE.md): "HTTP 200 is not verification — the
captured image is." Every iteration produces one and commits it.
There is no "this one doesn't need a snapshot." If the iteration
ships UI, run `pnpm --filter @plugin/host snapshot` and visually
inspect the JPEG. If it ships a contract / config / pure function,
write an API-surface or resolver-output JSON to
`plugin/snapshots/<phase>/`. The format changes; the discipline
doesn't.

### The verification command by iteration type

Pick the row that matches what your iteration produces. Multiple rows
may apply. If no row fits, you don't understand the iteration well
enough yet.

| You produced … | The verification command is … |
| --- | --- |
| A Next.js page / route / layout | `pnpm dev` boots clean; `curl http://localhost:3000/<route>` returns the expected HTTP code; response body `grep`-matches the seeded fixture data. THEN open the page in a browser. |
| A server action | The button that calls it works end-to-end: `curl` the page that invokes it; observe the post-action state via either a second curl or via the source file the action wrote to. |
| A React component | A Vitest test in jsdom/happy-dom mounts it via `@testing-library/react`, asserts on visible text + a representative user interaction. Hook-using components REQUIRE `"use client"` at the top of the file. |
| A pure function | A Vitest test exercises the happy path + at least one error path. Assertions on shape, not just type. |
| A workspace package | `pnpm typecheck && pnpm test && pnpm lint` green at workspace root, AND the package's public exports get imported + called from a test file. |
| A CLI / one-off script | `pnpm exec tsx <path>` exits 0, stdout grep-matches the expected output. |
| A YAML / fixture / config | A test parses it and asserts on the resulting structure. |
| Wiring between packages | A test composing the wired pieces succeeds — typically via `createTestHost({...})` for plugin wiring. |

### Commit-body evidence requirement

Every iteration commit must include a `Verified:` block in the body
listing the commands you ran and the success criteria observed.
Example:

```text
Verified:
  GET /admin/gates → HTTP 200, body contains "OBL-007", "34 CFR"
  GET /admin/missing → HTTP 404 (notFound() works)
  pnpm test → 270 passed across 26 files
  pnpm lint → 0 warnings
```

If you cannot produce that block, **do not stage the commit**. Run
the artifact first. If running fails, fix and retry. If running is
genuinely blocked by something outside your control, that's a stop
condition — surface it to the user; do not commit through it.

### What past me got wrong (preserved as a permanent reminder)

Iterations **5.4** and **5.5** of this build:

- Claimed `/admin/<section>` rendered forms ← it did not; Next returned
  500 because `transpilePackages` doesn't rewrite nodenext `.js`
  imports to `.ts` source files. Webpack's `extensionAlias` was
  missing from `next.config.mjs`.
- Claimed Save persisted ops ← Save was never clicked because
  no one ever loaded the page.
- Were committed because typecheck and 270 unit tests were green.

A single `pnpm dev` + `curl localhost:3000/admin/gates` would have
returned `HTTP 500` and forced a fix before any commit. The discipline
to do that was already in the parent CLAUDE.md. It was ignored.
**That mistake will not be ignored here.**

---

## Boot the host before claiming any UI iteration done

```bash
cd plugin/apps/host
pnpm dev           # background process; output goes to next.log
# wait until "Ready in <N>s" appears
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/admin
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/admin/<your-section>
# all must be 200 (or the expected non-200) BEFORE you commit
```

If a curl returns 500, read the dev-server output. The error message
will name the file and line. Fix, save, curl again. Only when every
relevant route returns the expected status — typically 200 for
present, 404 for absent, 500 NEVER for an iteration claiming to ship
that route — is the iteration complete.

---

## Resume protocol when re-entering plugin/

```bash
cd plugin
git log --oneline | grep '^[a-f0-9]* plugin:' | head -10   # recent iterations
pnpm typecheck && pnpm test && pnpm lint                    # workspace health
ls apps/ packages/ plugins/                                 # current shape
tail -200 DECISIONS.md                                      # recent judgment calls
```

If any of typecheck / test / lint is red, **your first task is to
fix the break before opening any new iteration**. No new work on a
broken workspace.

`DECISIONS.md` is the append-only audit trail; the latest entries
are always the operative position when they conflict with older
ones. Ad-hoc design docs live in `temp/` (gitignored).

---

## Naming and discipline rules specific to this subtree

- **Module-resolution mode is split.** Workspace packages use
  TypeScript `moduleResolution: nodenext` and write `.js` extensions
  on relative imports (so the packages are directly Node-runnable —
  see DECISIONS.md D-0006). The Next host (`apps/host/`) uses
  bundler-style imports without `.js` and relies on the `@/*` path
  alias for non-trivial paths. The `next.config.mjs` Webpack
  `extensionAlias` setting maps `.js` imports inside transpiled
  workspace packages back to the `.ts` source so they work in Next.
  **Adding a new workspace package or a new file in apps/host? Confirm
  imports work in both contexts (vitest typecheck AND Next dev) before
  committing.**

- **Sibling-plugin imports** allowed ONLY via `apiRefs.ts` or
  `extensionPoints.ts`. The boundary walker
  (`__tests__/boundary.test.ts`) enforces this; it will fail loudly
  on any other sibling-plugin import in non-test source.

- **`"use client"` on every interactive component.** React components
  that use hooks (`useState`, `useEffect`, `useTransition`, etc.) OR
  attach event handlers (`onClick`, `onChange`, `onSubmit`) at the
  outer JSX level must open with `"use client"`. Barrel-re-exported
  components MUST be marked or the server-component compiler
  refuses imports from the barrel in server contexts.

- **DECISIONS.md is append-only for the audit trail.** Every
  judgment call gets a numbered entry with options + chosen + why.
  Future agents read this to understand why the codebase looks the
  way it does.

- **No skipping the verification step "just this once."** The whole
  point of the rule is that the rule has zero exceptions. If you find
  yourself wanting to skip verification because the change is "trivial"
  or "obviously correct," that is the moment to verify. Trivial changes
  miss the verification ritual exactly because they feel trivial.

---

## Docs are part of the iteration, not a follow-on

The Backstage-style docs site lives at [docs-site/](docs-site/) and
is the canonical narrative for this framework — every plugin,
extension point, ApiRef, and framework concept is documented there.
See [docs-site/HANDOFF.md](docs-site/HANDOFF.md) for the site map and
how to extend.

**The rule:** when an iteration ships a new plugin, framework
surface, or significantly changes an existing one, the doc update is
part of the SAME commit. Not a follow-on. Not "I'll write the docs
later." If the iteration's nominal artifact is a code change,
the cycle still ends with the docs caught up. This mirrors the
parent [CLAUDE.md](../CLAUDE.md) discipline that persona-reachability
is the test of done for UI surfaces — for framework surfaces, doc-
reachability is the equivalent.

What "doc-reachable" means per surface:

- **A new plugin or module** — add `docs-site/docs/plugins/<id>.md`
  with the standard frontmatter; check it appears on the Plugins
  card-grid index.
- **A new framework concept** (a new ApiRef, an extension point, a
  built-in service, a contract surface) — add or extend the
  corresponding page under `docs-site/docs/framework/`. The page
  exists if a future plugin author would search for the concept.
- **A manifest change** that affects `consumes` / `contributesTo` /
  `apiRefs` / `extensionPoints` — run `pnpm docs:generate` so the
  generated reference pages (plugin inventory, reference graph, API
  and extension refs under `docs-site/docs/reference/generated/`)
  catch up. The generator walks the workspace deterministically; the
  diff in the regenerated files is the receipt.

**Verification** for any doc-touching iteration:

```bash
cd plugin
pnpm docs:generate    # regenerates inventory if manifests changed
pnpm docs:build       # static-site build; fails on broken links / bad frontmatter
```

Both must succeed. The build catches the doc-side bugs (broken
internal links, missing frontmatter fields, sidebar misconfigurations)
the same way `pnpm test` catches code-side bugs.

**Do not commit:** `docs-site/build/`, `docs-site/.docusaurus/`, or
any `node_modules/` directory. These are generated / installed; the
`.gitignore` covers them. `git add -A` from the repo root will sweep
them up if they exist locally — prefer staging specific paths
(`git add docs-site/docs/...`) over blanket `-A` when committing
doc edits.

---

## Storybook: every UI primitive has a story next to it

The Storybook app lives at [storybook/](storybook/) (Storybook 8 +
React-Vite, alongside [docs-site/](docs-site/)). Together they form
the documentation pair:

- **`docs-site/`** is the **narrative** — markdown about plugins,
  framework concepts, ApiRefs, extension points. Read it when you
  want to understand *why* something exists or *how* to use it from
  prose.
- **`storybook/`** is the **visual reference** — live, interactive
  instances of every UI primitive variant. Read it when you want to
  see *what* a component looks like, twiddle its props, and verify
  visual behavior at the component level.

Stories are discovered by file convention via a glob in
`storybook/.storybook/main.ts`. No manifest changes, no
registration — adding a new component with a `.stories.tsx` next
to it makes it appear in storybook automatically. The same logic
applies to plugin domain composers: any
`plugins/<id>/src/components/Foo.stories.tsx` lands in storybook
the next time it boots.

**The rule:** when an iteration ships a new primitive in `@plugin/ui`
or a pure-render domain composer in `plugins/<id>/src/components/`,
the `.stories.tsx` next to the component is part of the SAME
commit. Not a follow-on. The story is the visual contract — adding
a new prop / variant / size without updating the story is a finding.

What "story-reachable" means per surface:

- **A new primitive in `@plugin/ui/primitives/` or `@plugin/ui/layouts/`** —
  ships with a `*.stories.tsx` next to it covering every variant +
  representative composition (default + each meaningful state).
- **A new pure-render component in `plugins/<id>/src/components/`** —
  ships with a story that passes fixture data (typed; the story's
  fixtures import from the same source as the component, so a type
  change breaks both the component and the story in lockstep).
- **A new design token** (color / spacing / type ramp) — surfaces
  in the `storybook/stories/tokens.stories.tsx` catalog. If
  `tokens.css` gains a new `--ui-*` variable, the catalog grows.

Components that AREN'T story-reachable, by design:

- Async server components (Next.js pages, anything that calls
  `headers()` / `cookies()` / `getApi()` / `getMeetingsStore()`
  directly). Stories render in a browser; server-only APIs can't.
- Their VIEWS render in storybook. The pattern is **View / Shell**:
  the Shell is async and fetches data; the View is pure and takes
  data as props. The story imports the View. If a component is
  shaped like a shell-and-view fusion, that's the moment to split
  before writing the story.

**Verification** for any storybook-touching iteration:

```bash
cd plugin
pnpm storybook:build     # static build; fails on broken stories /
                          # missing imports / typecheck errors
```

For local development:

```bash
pnpm storybook            # dev server at localhost:6006
```

**Stories use design tokens, not literal values.** A story with
`background: "#5e6ad2"` is a finding — use `var(--ui-accent)`. The
boundary test at `__tests__/uiTokenBoundary.test.ts` enforces this
for production code; the same discipline applies to stories. The
`design-consistency` skill catches the rest.

**Stories complement, not replace, unit tests.** Stories prove
visual behavior; Vitest tests prove logic. Both live next to the
component (`Foo.tsx`, `Foo.test.tsx`, `Foo.stories.tsx`).

**Do not commit:** `storybook/build/`, `storybook/node_modules/`.
The `.gitignore` covers them; prefer staging specific paths
(`git add packages/ui/src/primitives/...`) over blanket `-A`.

---

## Access control: config-first, every surface declares its gate

Authorization is a four-stage ladder: identify the principal →
check role → check relationship to the target → record the
attempt. Every server action declares its access posture (an
explicit "open with reason" is a posture; missing is not).
Every server-component page that reads scoped data declares its
visibility check before reading. Every UI affordance that
triggers a gated action consults the same predicate the action
enforces.

The three layers — UI gate, action policy, data scope — must
read the same predicate from the same source. Drift between
them is the failure mode the parent CLAUDE.md cites as the
three-point invariant: a stricter UI than action policy, or a
stricter action policy than data scope, is a permission bug
waiting for the next iteration to surface. The cure is one
source of truth — the resolved config — that all three layers
consult.

Roles, predicates, and the policies that gate actions are
**configuration**, not code. Plugin code declares the schema
shape via `contributes.sections`; the host's layered config
(federal → state → district → school) supplies the values; the
existing `.floor()` enforcement keeps a federal/state baseline
inviolable downstream. Adding a new role or tightening a
policy for a deployment is a YAML change, not a code change.
The narrow set of access-control concepts that ARE code — the
gate function shape, the canonical ApiRef, the `policy` seam
on server actions, the UI primitives — exist to make the
config-first model executable, not to encode policy in
TypeScript.

Denied attempts are audit signal. The same correlationId that
threads a cross-plugin call chain through audit threads through
denial records too — so "what did this user try to do that they
couldn't?" is a queryable trace, not a forensic reconstruction.

If you find yourself reaching for an inline persona check, a
hand-rolled `if (persona.kind !== "admin")` allowlist, or a
string-keyed permission that doesn't appear in config — that's
the moment the framework's seam is missing or you're
side-stepping it. Both are escalations, not shortcuts.

---

## Self-reflection: what corrupted the agent's discipline

Past failures of this iteration loop, captured so future iterations
don't repeat them:

1. **Trusted abstract test signals over concrete runtime probes.**
   270 passing unit tests and a green typecheck became the "iteration
   done" trigger. The Next dev server was never booted. The cure is
   not "more tests"; it's "run the artifact."

2. **Treated verification as optional decoration.** The instructions
   were already in CLAUDE.md. The pattern was: commit, then "I'll
   verify next session." That delay turned into "never." The cure is
   blocking the commit on the verification command.

3. **Lost track of the production runtime as a separate beast.**
   Workspace tests run under Vitest + nodenext (`.js` imports
   resolved). The Next dev server runs under Webpack + bundler
   resolution. The same code path can pass one and fail the other.
   The cure is naming the distinction explicitly (above) and ALWAYS
   probing the production runtime, not just the test runtime.

4. **Used "running long" as cover for skipping work.** Toward the end
   of long sessions, the verification step was the first to fall off
   the iteration cycle "because the response is getting long." The
   cure is treating verification as more important than another
   iteration of new work — a green commit-with-evidence beats two
   broken iterations every time.

---

## When you genuinely don't know how to verify

If the verification command for an iteration isn't obvious:

1. **Stop.** Don't guess and commit.
2. Re-read the rows in the verification table above.
3. If still unclear, surface the question to the user. "I'm about to
   commit X but I'm not sure what success criterion to verify. Should
   I [option A] or [option B]?"

Asking is cheap. Lying in the git log is expensive.
