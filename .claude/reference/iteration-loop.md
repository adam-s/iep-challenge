# The journey loop

How an unsupervised iteration loop drives correctness across the
product. The loop's premise is that the system's hardest bugs are
**cascades** — one persona acts, and the data has to land correctly in
every other persona's view at every subsequent step. A single-persona
surface walk cannot find these. The journey loop can.

This is the operational complement to [`lift-loop.md`](lift-loop.md).
The lift loop ships surfaces. The journey loop verifies cascades
between them. Both run.

---

## What a journey is

**One mutation rippling through every persona.** An admin opens an
amendment; that single event triggers a state cascade — notice fans
out, parents acknowledge, signers gate, eventually a new IEP version
goes effective. The journey's correctness is the cascade: every
persona's derived state at every step matches what should be true for
them at that moment.

A journey's cast is **every persona who reacts to anything in the
cascade**, not the single actor who triggered it. Most journeys cast
all six persona kinds (`administrator`, `case_manager`, `specialist`,
`teacher`, `guardian`, `auditor`) even when only one acts per step.

Journey JSON lives in
[`apps/control-room/workflows/`](../../apps/control-room/workflows/),
validated against the Zod schema in
[`workflow-schema.ts`](../../apps/control-room/src/orchestrator/workflow-schema.ts).

## Derived state is the source of truth, not the screenshot

The unit of check is per-persona derived state, not per-persona JPEG.

- **Derived view** — DB query + rights filter pass. Cheap. Computed
  for every (persona, step), always.
- **Rendered view** — Playwright capture + DOM parse. Expensive.
  Computed only when the persona's derived view *changed* vs. the
  prior step.
- **Agreement** — derived ≡ rendered. Only meaningful when a render
  ran for that step.

A persona whose derived view didn't change between step T and step
T+1 gets a "no-change" marker in the grid — derived was still
captured and asserted, but the screenshot was skipped. The thumbnail
from the last changed step carries forward visually. This is how the
loop pays for itself: most steps move one persona's state; the other
five are flat for that step.

**The hash that gates the screenshot reflects what the persona can
see, not the full DB row.** A timestamp updating with no visible
effect counts as no-change. If a mutation changes data the operator
can't see, that's a separate signal worth flagging — but it doesn't
trigger a re-render.

## The loop

One iteration = one journey from author → run → triage → fix → quality
→ commit → schedule next.

1. **SELECT.** Pick the next cascade. Priority queue (top wins):
   - An OBL in
     [`enforcement-map.md`](../../docs/case-management-research/enforcement-map.md)
     that touches ≥2 personas (notice, consent, signing, handoff,
     transfer) and has no workflow file yet.
   - A LIFT-INVENTORY row lifted recently with no journey coverage.
   - A previously-green journey that's started failing (regression
     before greenfield).
   - A persona pair whose cascade has never been exercised
     (e.g., `specialist → case_manager` post-eligibility).

2. **AUTHOR.** Write the workflow JSON. Cast every persona who
   reacts. Steps are `navigate` / `act` / `snapshot`. Each step
   carries `expects` enumerating derived predicates for *every*
   persona, not just the actor: at step T, parent has 1
   amendment-pending in queue; teacher has 1 fyi badge;
   case_manager has 1 consent-awaiting row.

3. **RUN.** `pnpm --filter control-room run-workflow <slug>`. The
   engine computes derived for every persona per step, hashes,
   skips screenshots for unchanged personas. Stores results under
   `.snapshots/control-room/runs/<slug>/<runId>/`.

4. **TRIAGE** four bug classes — this is the diagnostic that
   per-persona derived enables:

   - **Wrong derived for a persona at a step** → data didn't
     propagate. Admin sent the notice, case_manager's derived queue
     is empty. Fix is at the query / domain-event layer.
   - **Right derived, wrong rendered** → UI doesn't honor the data.
     case_manager's queue includes the row in derived but the page
     doesn't show it. Fix is at the surface.
   - **Action available when it shouldn't be / unavailable when it
     should be** → rights or state-machine bug. Parent's consent
     form is enabled before the notice was delivered. Fix is in
     `@iep/domain/rights` or the relevant state machine.
   - **Visual debt on the changed surface** → the rendered JPEG
     reads as wireframe. Fix by lifting from
     [`prototypes/iep-app-shells/`](../../prototypes/iep-app-shells/)
     per [`lift-loop.md`](lift-loop.md). This is the *green-run-but-
     ugly* case: a journey passes all asserts and the loop's still
     allowed to improve UX.

5. **FIX one thing.** One iteration = one focused diff. If the
   journey surfaced three bugs, three iterations. The loop's
   guarantee is that each fix lands cleanly; a multi-fix iteration
   loses that.

6. **QUALITY SKILLS** — relevant to the diff, not all four every
   time:

   - UI/UX edit → [`design-consistency`](../skills/design-consistency/SKILL.md)
   - services / data / domain edit → [`red-team-review`](../skills/red-team-review/SKILL.md)
   - tests touched or thin coverage → [`test-red-team`](../skills/test-red-team/SKILL.md)
   - load-bearing `@iep/domain` / `@iep/data` invariant → [`mutation-red-team`](../skills/mutation-red-team/SKILL.md).
     Expensive; run on every Nth iteration or when the diff names a
     guard, not every iteration.
   - regulatory text on surface → [`citation-audit`](../skills/citation-audit/SKILL.md)

7. **COMMIT, THEN IMMEDIATELY PICK THE NEXT ONE.** One themed
   commit per iteration. Do **not** schedule a wake-up or invoke
   `/loop` — iterations chain within a single response. When a
   response ends (output-size limit), the next user message
   resumes the loop; the MANDATORY block at the top of
   [CLAUDE.md](../../CLAUDE.md) is the resume contract.

## Stop conditions

- User says stop → stop.
- Workflow schema validation fails → fix and retry the same iteration
  (does not stop the loop).
- Dev server / orchestrator won't start → real config issue; this
  stops the loop until the user is notified.
- Many cascading failures across personas in one run → orchestrator
  regression, not a per-feature bug; stop and triage.

## Prerequisites

Before the loop can run, the control-room harness needs:

1. **Phase 1 of [`temp/control-room-improvements.md`](../../temp/control-room-improvements.md)**
   (collapse two-process model). Today the orchestrator spawns
   deleted `apps/admin` + `apps/case`; no workflow can start.
2. **Derived-hash-gated snapshotting** (Phase 1B in that doc). Without
   this the loop is too expensive — every step captures every
   persona's full page.
3. **Per-persona expects** (part of Phase 3). The journey can only
   assert "case_manager has the queue item" if `expects` accepts
   a predicate scoped to a non-actor persona.

The loop should land Phase 1, then Phase 1B, then the smallest
possible Phase 3 (just the per-persona expect form), then iterate.

## Persistence

Each iteration's artifacts:

- A checked-in `apps/control-room/workflows/<slug>.json` (new or
  updated).
- One or more commits on the working branch — the fix(es) and any
  test additions.
- A run directory under `.snapshots/control-room/runs/<slug>/<runId>/`
  with manifest, per-step derived/rendered/agreement JSON, and JPEGs
  for changed personas only.
- A line in the iteration ledger (currently the commit log; promote
  to a dedicated file only if commit messages stop carrying enough
  context).

## What this loop is *not*

- Not a replacement for the lift loop. Lift loop ships surfaces;
  journey loop verifies they compose.
- Not a single-persona walk. A workflow with cast `[case_manager]`
  testing one screen is fine but isn't a journey in this loop's
  sense.
- Not a screenshot factory. The screenshots are a byproduct; the
  derived assertions are the contract.
- Not a place to add features that the journey didn't surface. If
  the loop's iteration didn't expose the need, the feature waits
  for an iteration that does.
