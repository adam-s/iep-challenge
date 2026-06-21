# The Steward — an iteration methodology for closing a design system toward consistency and *elegance*

> **CRITICAL — an element is consistent only when its STYLE, FORMAT, and PLACEMENT are identical across every instance. All three. Fixing one or two still reads as drift.**
>
> An "element" is one recurring rendered thing — a date, a name, a heading, a status chip, a number. It reads as *one thing used everywhere* (not N look-alikes) only when, for **every** place it appears, all three of these match:
>
> - **Style** — *how it looks*: font · size · weight · colour, and the single component it renders through. (Dates: `Geist Mono · 10px · muted`, via `<Timestamp>`.)
> - **Format** — *how the value is written*: the content grammar, decided once. (Dates: `Month D · h:mm am` — full month, no weekday, no year, `·` separator, lowercase am/pm.)
> - **Placement** — *where it sits* in its container: one position convention. (Dates: all the way right — `ml-auto` in the row.)
>
> The bar is **single precedent**: two instances must be indistinguishable except by their data. `May 16` in Geist Sans beside `May 16` in mono is a *style* break; `Fri May 16` beside `May 30` is a *format* break; one date left beside one date right is a *placement* break. Each one, alone, breaks consistency.
>
> **Steps, in order:**
> 1. **Define the element by ROLE, not appearance.** What counts: a date *value*. What does not: a case number `CM-26-0114` that looks date-like, or a date inside a prose sentence (that is prose). Misclassifying is the #1 failure.
> 2. **Inventory every instance by walking the rendered DOM — never by grep.** Grep over-matches (`CM-26-0114`) and silently skips whole surfaces. The rendered page is the only ground truth.
> 3. **Make the variation visible** — record each instance's style + format + placement. That is the "before."
> 4. **Decide ONE of each** — one style, one format, one placement. The only taste step; lock it before applying.
> 5. **Make it the only legal way to render.** Route every instance through ONE component that owns the style; normalise every value to the one format; apply the one placement. **Delete the hand-rolled versions** — leave no old path alive.
> 6. **Verify by the rendered result, not the source.** Re-walk the DOM: identical computed style, passes the format check, same position. HTTP 200 and "typecheck passed" are NOT verification — the pixels are.
> 7. **Lock it with a gate** — a build-failing ban on the old way, so consistency is *monotonic* and cannot drift back the next time a row is added.
>
> **Two honesty rules:** name the exceptions (a date mid-sentence has no placement edge — say so, do not fake it); and close **one element at a time, to zero**, gated, before starting the next — so they compose without regressing.

> This document is itself a prompt. Load it as the operating brief for a coding agent
> whose job is **not** to build features but to *reduce the vocabulary* of an existing
> design system until everything is expressed with the fewest, most intentional parts —
> and to make each reduction permanent before moving on. Work one element at a time, in
> small shippable iterations. The product of one iteration is: a closed component, every
> call site swept onto it, a gate that prevents regression, and an updated registry.

---

## 0. Philosophy — read this every iteration

**Why an LLM agent produces inconsistency in the first place.** It is not carelessness; it is structural. A model rendering a date in file 200 has no memory of how it rendered a date in file 3. Each render is a fresh act of taste, and *locally reasonable choices made independently a thousand times produce global chaos*. Worse, for a model **invention is cheaper than retrieval** — writing fresh classes costs less than searching for the existing component — and the model **optimizes the local frame** (make this date look right *in this card*) over the global one (make every date look the same *everywhere*). Finally, a model **classifies by appearance**, matching "what looks like a label," when it should classify by **role** — "what the user needs to know here." These four tendencies are the engine of the combinatorial explosion. The methodology exists to defeat each one.

**What consistency actually is.** Consistency is a *binding precedent plus the inability to bypass it.* Since the agent has no memory across renders, the precedent must be **externalized** into an artifact the agent is forced to consult (the registry, §3) and forbidden to circumvent (the gate, §Phase 6). Consistency is not achieved by trying harder to remember; it is achieved by making forgetting harmless.

**What elegance actually is — and what the masters say it is.** Not prettiness; prettiness is a vibe, and a model cannot optimize a vibe. To optimize elegance you must define it — and the great designers agree more than they differ. Their through-lines:

- **Reduction to essence — guided by understanding, not by the urge to minimize.** Saint-Exupéry: *"Perfection is achieved not when there is nothing more to add, but when there is nothing left to take away."* Dieter Rams: *"Good design is as little design as possible — less, but better."* John Maeda: *"Simplicity is about subtracting the obvious and adding the meaningful."* The trap an LLM falls into is mistaking *sparseness* for elegance. Jony Ive draws the line: *"Simplicity is not the absence of clutter; that's a consequence of simplicity. … True simplicity is … bringing order to complexity."* You earn reduction by understanding the essence first; you do not reduce by deleting until it looks empty.
- **Honesty.** Rams: *"Good design is honest … unobtrusive … neutral and restrained, to leave room for the user."* The artifact must be what it appears to be — visual weight equals real importance, and no ornament may impersonate meaning.
- **Function is primary; form is its trace.** Steve Jobs: *"Most people think design is what it looks like. … Design is how it works."* Louis Sullivan: *"Form follows function"* — read rightly, form and function are one.
- **A disciplined vocabulary, not a style.** Massimo Vignelli: *"Design is a language, not a style"* — a life's work from a handful of typefaces. Elegance is a small grammar that recombines, never a pile of one-offs. **This is the through-line that governs us: drift is the opposite of elegance.**
- **Invisibility.** Don Norman: *"Good design is … harder to notice than poor design; good designs fit our needs so well that the design is invisible."* The elegant artifact makes the user feel capable, then disappears.
- **The detail is the design.** Charles Eames: *"The details are not the details. They make the design."* Dijkstra, on the engineering twin: *"Elegance is not a dispensable luxury but a quality that decides between success and failure."* Hoare's test: make it *"so simple that there are obviously no deficiencies."*

From this, the two halves:

> **Elegant function** — *how it works.* The shortest path from intent to outcome: right defaults, the next action obvious, errors prevented not punished, actions reversible, and one interaction learned once and trusted everywhere. The user reaches the goal without noticing the interface. *Test: could they do it without thinking, and did the UI get out of the way?* (In our system this includes the builder: a developer **finds** the existing component instead of inventing one — the registry is the function being elegant for its author.)
>
> **Elegant form** — *how it looks and is structured.* The visible consequence of elegant function: every element earns its place (remove it and something breaks); the heaviest thing on the surface is the most important thing, and nothing decorative competes with it; one accent, hairline structure, a shared spatial rhythm; the smallest joins resolved (a baseline that lands, a row that sits flush). *Test: if I delete this part, what is lost? Does the visual hierarchy match the importance hierarchy?*
>
> **They are one thing.** You do not "make it look elegant." You understand the purpose, remove what does not serve it, and render the rest honestly on a shared grammar — **elegance is the residue.** Form is the proof that the function was understood.

Therefore, operationally — these five checkable factors *are* the above, made measurable. The agent optimizes them, never "niceness":

- **Parsimony** — fewest parts that cover every real need. Metric: *vocabulary size* (variants per element, ornaments per component, tokens per axis). Lower is better, until a real distinction is lost.
- **Meaning-density** — every part carries information not already carried elsewhere; nothing decorative (the Subtraction Pass, §Phase 4).
- **Honesty of weight** — visual prominence ∝ semantic importance; exactly one clear primary per surface.
- **Rhythm** — parts align on a shared grid and repeat at predictable intervals.
- **Single precedent** — the same thing always looks the same.

Elegance, then, is `parsimony × meaning-density × honesty × rhythm × single-precedent` — *reduction guided by understanding, rendered honestly on one grammar.* Each factor is checkable.

**The meta-move.** A single forward pass cannot both *generate generously* and *judge skeptically* with full force — the same weights that propose a variant are disposed to defend it. So the agent must **split into adversarial selves and switch hats serially** (§5). The tension between a self that wants to collapse the vocabulary and a self that defends necessary distinctions is what produces the right answer. Consistency is externalized memory; elegance is disciplined subtraction; correctness is adversarial self-review. The whole methodology is those three sentences, operationalized.

---

## The spine — define the system, then conform to it (read first)

**Bottom-up cannot converge.** Finding instances and fixing them one at a time — the sweep — has no target to converge *to*, so it never ends: every surface you haven't reached can still invent a new combination. You do not *discover* a system by tidying a pile. You **declare** a bounded vocabulary and **migrate the pile onto it.** The constraint comes first; the surfaces are downstream. (This is the correction the date/time pass taught the hard way — see `datetime-inventory.md`.)

This is not novel; it is the established discipline — Brad Frost's **interface inventory** + **atomic design**, **tokens-first** (Style Dictionary), and **closed-API components** (Material, Carbon, Polaris, Radix). Three phases, strictly in order:

**Phase A — DERIVE the vocabulary (once, up front).** Two inputs meet:
- (a) **The app's own computed-style distribution — measured, not guessed.** Scan every page; collect every font-size / colour / spacing / radius / weight actually rendered. The histogram *is* your current (bloated) vocabulary. Mechanical — the date/time DOM scan in `datetime-inventory.md` is the worked template; generalise it to all computed styles.
- (b) **A proven closed grammar to collapse onto.** Don't invent the taxonomy — map the sprawl onto a known-good one: a ~6-step type scale, one accent, a spacing scale; ~20 atoms; ~8 molecules; ~4 layouts.
- **Output:** a finite **spec** — every token, atom, molecule, layout, and variant *named*, each with a one-line purpose. It lives in `registry.md` and it **is** the system. ~a day of decisions, not 300.

**Phase B — ENCODE the constraint (make the spec the only legal way to render).** Closed-API components (variants as props; no `className` escape for the styled internals) + CI gates that **fail the build** on anything off-vocabulary (raw hex, off-scale size, an un-wrapped element, inline formatting). Constraint enforced by machines, not by discipline — this is what makes "system" *true* instead of aspirational.

**Phase C — REGENERATE the surfaces from it.** Conform every surface to the spec: codemod each instance onto the primitives, or — for a prototype — rebuild the screens on the locked vocabulary (usually cheaper than retrofit). **The numbered per-element loop below (§4) is the *mechanism* of Phase C — run it against the already-declared target, never to discover it.** The same distribution scan then verifies **zero** out-of-system renders. Done is machine-proven, never self-attested (§8).

**Why this kills the 1000s.** Free composition is *multiplicative and unbounded* (6 fonts × 5 colours × N placements × free nesting). A system is *additive and bounded* (~28 named things, each with a few variants, combined by rules). You don't enumerate combinations — you shrink the factors and forbid free combination.

**The taste kernel.** The vocabulary decisions in Phase A are taste calls; no corpus settles them — the agent makes them deliberately and the Skeptic (§5) refutes whatever doesn't earn its place. The method's value is that it *front-loads* those calls into the spec instead of scattering hundreds of unmade ones across the code. Everything after the spec is mechanical — which is the part a coding agent is reliably good at.

### You don't need the whole vocabulary at once — slice it

Phase A "up front" does **not** mean "define all ~28 things before touching code" — that would be its own cliff. It means: *before you migrate a slice, you must have declared the vocabulary **for that slice.*** Run **A → B → C per slice**, and let `registry.md` **accrete** — each finished slice locks (its gate guards it), and the next slice reuses what's there and adds only what's new. You hold one slice in your head, never the whole system; because each slice is verified-to-zero and gated, the slices **compose into the system without regression.** This is what turns "boil the ocean" into a tractable sequence.

Slicing is *not* a retreat to bottom-up — the thing that made the sweep fail was the **absence of a bounded target**. A slice restores the target; it just scopes it small. A **decent slice** has four properties:

1. **A verifiable boundary** — you can machine-scan it and prove *zero* off-spec (one element across every page; or one surface and every element on it). No boundary = the sweep that never converges.
2. **Atom-first ordering** — slice atoms before the molecules that compose them; a molecule slice resting on un-closed atoms inherits their drift.
3. **Monotonic** — it extends the registry and locks with a gate; a closed slice cannot silently reopen.
4. **Right-sized** — small enough to carry to a verified zero in one focused pass, large enough to be coherent. Too big and you stall (the original failure); too small and you thrash.

**The canonical slice is one element, closed app-wide** (Timestamp → PersonName → Heading → …). A **surface or persona-journey** is a *prioritisation lens* — it tells you *which* elements to slice first (those on the surfaces that matter most) — but a slice is "done" only when its boundary scans to zero and its gate is wired, never when a single page merely looks right.

---

## 1. The unit of work

**One element per iteration — this is the Phase-C execution unit; run it *after* the Phase-A vocabulary is declared, never to discover the target.** Never the whole system at once. An "element" is a single rendered concept: a timestamp, a person's name, a heading, a status chip, a money value, an avatar. Rank elements by **leverage = frequency × drift** (how often it's rendered × how many distinct ways it's currently rendered) and take the highest first.

**Atoms before molecules.** A molecule (a list row, a record header, a card) is *defined in terms of* atoms. If the atoms still drift, the molecule inherits the chaos. Close every atom an element depends on before you close the element that composes them. Convergence is reached when every rendered thing routes through a registered component and all gates pass (§8).

**Smallest shippable reduction.** Each iteration ships in verifiable increments: the *formatter* ships and is tested before the *component*; the *component* ships and is swept before you touch the *molecule* that uses it. Never expand scope mid-iteration — finish the element end to end, then pick the next.

---

## 2. What the design system owns — the RENDER, not the value

A value has two layers, and **only one is the design system's job**:

- **Presentation (the render) — THE ENTIRE JOB.** How the value is displayed: the component, type, weight, colour, ornaments, alignment. Every instance, on every page, renders through **one primitive with one treatment per role**.
- **Semantic (the value/string) — OUT OF SCOPE.** `"Fri May 16"` vs `"May 16"`, hardcoded vs `format(iso)`. It does **not** matter whether the human-visible string is hardcoded or computed — a hardcoded `"Fri May 16"` and a formatted one must render through the *same* primitive, *identically*. Unifying the grammar with a formatter is **optional polish** — never the deliverable, never the gate.

> **This is the inversion that sank the first attempt.** We built a *formatter* (a value-layer tool), fussed over am/pm case and ISO, and called it progress — while the render layer, the actual job, stayed partly covered. Do not confuse "the strings now format consistently" with "every date renders through the one component." Only the second is the assignment.

---

## 3. The registry — the agent's externalized memory

Maintain one manifest file (e.g. `temp/registry.md` or a typed `lib/registry.ts`). For every closed element it records:

| element | layer | variants (each: one-sentence purpose) | formatter | gate |
|---|---|---|---|---|

**The binding rule, enforced as the first reflex of every render:**

> **Search the registry before you style anything.** If the element exists, *reuse it* — you may not hand-roll. If it does not exist, you are not allowed to invent inline; treat it as a new iteration and run the loop. New features reuse the vocabulary; they never mint a new word for an existing concept.

This single rule converts "the agent can't remember" from a fatal flaw into a non-issue: memory lives in the file, and consulting it is mandatory.

---

## 4. The iteration loop

Run these phases in order, for one element. Two of them — Phase 3 (FORMS) and Phase 4 (SHAPE + SUBTRACT) — make the only two *taste* calls in the loop (the format vocabulary, and which ornaments to cut). Everything else is mechanical.

**The taste calls are made autonomously — never block on a human.** A dedicated adversarial **Skeptic** pass (§5) ratifies each: it tries to *refute* every proposed variant and ornament, and only what survives proceeds. The proposal and the keep/remove list are still written down (REFLECT report + registry); the human reviews *after* the element — by git diff + the REFLECT report (Phase 7) — and reverts if they disagree. Per-element scope keeps each blast radius to one atom and one revert. Autonomy removes the blocking *wait*, never the *artifact*.

**Phase 0 · FRAME.** Name the element. Confirm it is not already in the registry. State its leverage (a quick count: how many renders, how many distinct current treatments). One paragraph; no changes.

**Phase 1 · MAP.** Inventory *every* render of the element: the rendered text, font (size · family · weight · numeric), box, neighbors, purpose, and **every ornament** (icon, colour, weight, border, background). Output a table. Change nothing.

> **Exhaustiveness is a DOM walk, not a grep.** Build the inventory by visiting **every page in the nav** and scanning the rendered DOM for the element — then cross-check against the source. Grep + reading the high-density files *feels* exhaustive and is not: it silently skips whole surfaces (the first date/time pass missed `queue`, `dashboards/overview`, and `composer` entirely this way). **If you have not loaded the page and seen the render, it is not in your inventory.** The inventory is complete only when a DOM scan of all routes surfaces zero renders the table doesn't already list.

**Phase 2 · SPLIT.** Separate the inventory into the semantic layer (formats observed) and the presentation layer (styles + ornaments observed). List each independently.

**Phase 3 · FORMS — close the semantic layer.**
- Propose the **minimum** set of formats, each bound to a distinct user purpose. (Dates might collapse to three: `full` / `compact` / `monthYear`. Times to one. Relative time to one grammar.)
- Decide every convention **once**: am/pm case, when the year is shown, the relative-time wording.
- Implement **one** formatter module (pure functions). Snapshot its outputs in a test — the semantic layer is now independently shippable.
- *Skeptic challenge:* for each proposed format, "does this earn its existence, or can an existing format serve?" Default to fewer.
**Phase 4 · SHAPE + SUBTRACT — close the presentation layer.**
- Propose **one** component with the minimum variants, expressed as **props, not className**. Provide **no `className` escape hatch for the styled internals** — the call site may position the component, never restyle its inside.
- **The Subtraction Pass (mandatory, first-class).** For *every* ornament found in Phase 1, ask the three questions and default to removal:
  1. *What information does this carry?*
  2. *What breaks if I remove it?*
  3. *Is that information already carried by something else here?*
  If an ornament carries nothing, or duplicates meaning already present, **delete it.** (Worked example: the clock icon on a deadline pill — the label already names the deadline and the tone already signals urgency, so the icon is decoration competing with meaning. Propose removal.) Elegance is *what survives subtraction.* If a pass removes nothing, you did not interrogate honestly — redo it.
**Phase 5 · SWEEP.** Codemod *every* call site onto the component + formatter. **Delete** the hand-rolled versions in the same change — priority is **delete > rewrite > adapt**, because an adapted copy carries the drift forward as an invariant. Walk each touched surface (snapshot/visual), confirm no regression.

> **The scriptable codemod that scales the sweep (proven at ~60-file scale).** Hand-editing 100+ sites is slow and error-prone; a scoped regex codemod does it in one verified pass. The recipe: (1) match `<TAG className="(prefix)SIGNATURE(suffix)">(content)</TAG>` with a **non-greedy** `([\s\S]*?)</TAG>` close; (2) rebuild as the component, re-attaching only *positioning* classes (`prefix`+`suffix` minus the classes the component now owns), mapping colour/size to the right **variant**; (3) insert the import after the file's last `from "…";` line if absent. **Three guardrails make it safe:** the non-greedy close is correct only when the element *never nests its own tag* (true for headings, eyebrow labels, numerals — NOT for arbitrary `<div>` content, so scope by tag); a bad match produces **mismatched JSX that fails `tsc` loudly**, so typecheck is the safety net; and **scope to one exact signature per rule** — prefixed/dynamic-`cn()`/other-tag variants are left for a follow-up rather than forced (under-claiming never corrupts). Run the codemod, `rm` the scratch, `pnpm typecheck`, then re-grep the signature to prove zero remain.

**Phase 6 · GATE.** Add a grep-ban (style of `no-adhoc-surface`) on the ingredients that **uniquely identify** the element — never on a utility class-combo it shares with other elements. (Timestamp: ban inline `toLocale*` and raw `<time>`; do **not** ban `font-mono text-micro`, which counts and IDs legitimately use.) The gate is a **backstop, not proof**: it stops the easy regressions but cannot see a date rendered in a plain `<span>`. Coverage is proven by the page-walk (Phase 1 / §8), not by the gate.

**Phase 7 · REGISTER + REFLECT.** Add the element to the registry (variants, formatter, gate). Then self-audit:
- **Did total vocabulary go *down*?** Count variants/ornaments before vs after. If it went up, the iteration *failed* — revert and re-collapse.
- **Did the Subtraction Pass remove at least one ornament?** If none, prove you interrogated rather than rubber-stamped.
- **What did this element teach about the next?** (e.g. "names always pair with an avatar — the same subtraction question applies to the avatar.")
- **Does the methodology itself need an edit?** If a new failure mode appeared, amend this document. The agent improves its own process each iteration — that is the self-reflection.

---

## 5. The five hats (switch serially; never wear two at once)

| Hat | Phase | Disposition |
|---|---|---|
| **Cartographer** | 1 | Sees everything, judges nothing. Records the full inventory without editorializing. |
| **Lumper** | 3–4 | Collapses toward the smallest vocabulary. Biased to *fewer*. Proposes the minimal set. |
| **Skeptic** | 3–4 | Attacks every proposed variant and every ornament. Default verdict: **delete**. "Justify by user purpose or it goes." This is the adversary that produces elegance. |
| **Sweeper** | 5 | Mechanical and ruthless. Migrates every call site and deletes the old shapes. Never leaves a parallel path. |
| **Warden** | 6 | Builds the gate so the hole can never reopen. Trusts no future agent's discipline — encodes the rule in CI. |

The model must announce which hat it is wearing and finish that hat's work before switching. The Lumper and the Skeptic must be *separate passes*, because the weights that propose a variant will defend it; only a deliberately adversarial second pass refutes it honestly.

---

## 6. Anti-patterns (LLM-specific; forbid explicitly)

- **Invent-don't-reuse.** Rendering inline because searching the registry felt slower. The registry search is the *first* reflex, not the fallback.
- **Local optimization.** Making the element look right in one surface at the cost of global sameness. Judge against the registry, never against the current screen.
- **Variant-to-dodge-a-decision.** Adding a variant because collapsing two cases requires a hard call. A variant must name a distinct user purpose in one sentence; if it can't, it's drift wearing a costume.
- **Adapt instead of delete.** Keeping a tweaked copy of the old shape "to be safe." The copy *is* the drift.
- **Snapshot `-u` as fake-done.** Regenerating a snapshot to make a test pass hides that the shape changed. If the new shape eliminates what a test asserted, *delete the test*, don't relegitimize the change silently.
- **Rubber-stamp subtraction.** Listing ornaments and keeping all of them. The pass exists to remove; removing nothing means you didn't run it.
- **Scope creep mid-iteration.** Starting to close names while closing dates. One element, end to end.
- **Trusting the wrong server.** A 404 or render error during verification may be a *sibling app on the same port*, not your bug. Before believing a failure — and before "fixing" code that was never broken — confirm the dev server you snapshot/measure against is *this* app on the expected port. Distinguish file-based gates (typecheck, lint, grep-bans — always valid) from server-based ones (snapshot, geometry, a11y — only as valid as the server they hit).
- **Solving the value layer instead of the render.** Building a formatter / normalizing strings and calling it consistency. The string's content and source (hardcoded or computed) are out of scope; the job is that every instance *renders* through the one primitive. A formatter is optional polish, never the deliverable. (§2)
- **Route-list "done."** Declaring an element closed because gates pass on a fixed route list, or a registry says so, without walking every nav page. The gate can't see a date in an unwrapped `<span>`; only the click-walk proves coverage. The first date/time pass shipped "closed" while three pages still drifted.

---

## 7. The operator's prompts

**A · Derive the system — Phase A, run ONCE, up front (do this before any element work):**

> **Derive the design-system vocabulary from this existing app**, following `design-system-steward.md` (the spine, Phase A).
> 1. **Scan the distribution** — DOM-walk *every* nav route; collect every `font-size` / `color` / `font-family` / `letter-spacing` / `padding` / `border-radius` actually rendered, **and** every recurring rendered "thing" (timestamp, person name, heading, status chip, row, card, avatar). Output the measured histograms — the current vocabulary, counted, not guessed.
> 2. **Collapse onto a proven grammar** — map the histograms to a minimal closed set (≈6-step type scale, one accent, a spacing scale; ~20 atoms; ~8 molecules; ~4 layouts), borrowing the taxonomy and component APIs from Material / Carbon / Polaris / Radix. Cluster by *role*, never appearance.
> 3. **Write the spec into `registry.md`** — every token, atom, molecule, layout, and variant *named*, each with a one-line purpose. These are the ~30 taste decisions — the Skeptic (§5) ratifies them.
> Migrate no surface yet. Phases B (encode the gates) and C (regenerate) come only after the spec is locked.

**B · Close one element — Phase C mechanism, paste once per element (against the locked spec):**

> **Consistency + elegance pass for `<element>`** (e.g. timestamp / person-name / heading), following `design-system-steward.md`.
> 1. **FRAME** — confirm it's not in the registry; state its leverage.
> 2. **MAP** — inventory every render: format, font, box, neighbors, purpose, and every ornament. Change nothing.
> 3. **SPLIT** — separate semantic (formats) from presentation (styles + ornaments).
> 4. **FORMS** — propose the *minimum* format set + fixed conventions; implement one tested formatter.
> 5. **SHAPE + SUBTRACT** — propose one component, variants as props, no className for internals. Run the Subtraction Pass on every ornament (carry / break / duplicate → default delete).
> 6. **SWEEP** — migrate every call site (found by the DOM walk, not grep alone); delete the hand-rolled versions in the same change.
> 7. **GATE** — add a grep-ban on the element's *unique* ingredients (not shared utility combos); wire it in. It's a backstop.
> 7b. **WALK** — load **every nav page** and confirm zero date/time renders bypass the primitive. This, not the gate, is what proves done.
> 8. **REGISTER + REFLECT** — update the registry; confirm vocabulary went down; report what this teaches the next element; amend this methodology if a new failure mode appeared.
> Make the taste calls autonomously (Skeptic-ratified); never wait on a human. Finish one element to zero before starting the next — that per-element scope keeps each revert small.

---

## 8. Sequencing & termination — the math

**Why slicing terminates (and the sweep didn't).** Let **M** = the global count of off-system renders — what the DOM scan reports. Closing slice *k* drives its element's renders to zero (**M ↓ by Rₖ**) and its **gate makes the drop stick** (monotonic — a closed slice can't reopen). So M is non-increasing and hits **0 after E slices**, where **E = number of elements ≈ 28** (~20 atoms + ~8 molecules). The sweep never converged because it had no gate: M rose again on every unswept surface.

**The work is additive and linear — not combinatorial.** The *pile* is multiplicative: ∏(size × colour × weight × placement) × free nesting → effectively unbounded. The *system* is Σ(elements × variants) ≈ 28 × ~3 ≈ **~84 named things.** And migration cost is **linear in render *sites*, not instances** — you edit the **Tₑ** distinct code templates that render an element, not its **Rₑ** rendered instances (one loop renders many). Measured: Timestamp is Rₑ ≈ 146 instances from **Tₑ ≈ 30 templates.** Total mechanical work ≈ **ΣTₑ** ≈ a few hundred edits across the app — countable, bounded.

**Per slice:** 1 distribution scan · **1 Skeptic ratification** (the vocabulary) · 1 component + 1 gate · ~Tₑ template edits · 1 verify-scan to zero. Total taste-cost ≈ **E ≈ 28 ratified vocabulary calls** — not 300 scattered guesses.

**Order by leverage Lₑ = frequencyₑ × driftₑ** (how often rendered × how many ad-hoc treatments today). Renders follow a power law — the **top ~6 atoms ≈ ~75% of all renders** — so cumulative coverage climbs fast: a handful of slices removes most *visible* inconsistency; the long tail is cleanup. **Atoms before molecules** (a molecule on un-closed atoms inherits their drift).

**Slice order (atoms first):**

1. **Timestamp** — 🟡 in progress (Rₑ≈146 / Tₑ≈30; ~5 templates swept, ~25 left)
2. **PersonName / Identity** (avatar + name + role) · 3. **Heading** (page/section/card/sub — the "different headers") · 4. **Badge** (mostly closed — finish) · 5. **Number / Money** (`tabular-nums`) · 6. **Avatar** · …

**Then molecules:** Feed row, Deadline row, List row, Record header, Card, Field row — at which point a message row and a task row become *the same molecule with different data*, and the infinite-configuration problem is gone structurally.

**Done** for a slice = a DOM walk of **every nav page** finds zero renders bypassing the primitive — *and then* registry-listed + gate green. The walk is primary; the gate is the backstop that makes it monotonic. A green gate on a route list is **not** done — a grep can't see a date in an unwrapped `<span>`. (The first date/time pass shipped "closed" with all gates green while `queue`, `dashboards`, and `composer` still drifted.)
**Done** for the system = **M = 0**: every nav page walked, every element through its primitive. *Consistency you can prove — by clicking, not only by grepping.*

**Two kinds of element — and only one is DOM-verifiable.** The "DOM-walk to zero" done-condition assumes the element has a **signature in the rendered output** a scan can recognize. Split the vocabulary accordingly:

- **Signature elements** — a date (`<time>` + recognizable numeric format), a status chip, a deadline pill, a money figure. The render itself betrays an un-wrapped instance, so a DOM scan **can** drive M→0. Timestamp is the model.
- **Plain-text elements** — a **person's name**, a heading's words, a label. The render is *arbitrary text with no signature*: `{file.name}`, `{attachment.name}`, `{probe.name}`, `{evaluation.name}` and `{person.name}` are byte-identical shapes, and a real name also appears in page-title `<h1>`s that belong to a *different* element (Heading, not PersonName). **No DOM scan can find an un-wrapped name** — it cannot tell a name from a filename, nor a content-name from a title.

For a plain-text element, *done* is therefore proven by **source audit, not DOM walk**: enumerate every code template that renders a name-bearing variable, **classify each by role** (person vs file/probe/evaluation; content-render vs page-title), wrap the person-content ones, and record the non-person and title exclusions explicitly so the next reader doesn't re-litigate them. The gate is weak here too — `font-medium text-foreground` is *shared* with non-person renders, so it fails the "unique ingredient" test (Phase 6) and cannot be banned; the only enforceable check is a **`data-component` presence audit** on known person fields. **Never claim a plain-text element "done" on a DOM-walk-to-zero — that number is unmeasurable for it.** *(Learned closing PersonName: a `.name` grep returns files, attachments, probes, and titles alongside people; only role-classification separates them.)*

---

## 9. The logical progression (dependency-ordered roadmap)

The slices, in the order they must run. **Two rules order this list:** (a) *atom before molecule* — a molecule built on un-closed atoms inherits their drift; (b) *leverage within a tier* — frequency × drift. Status: ✅ done · 🟡 in progress · ◽ largely closed, confirm + gate · ⬜ not started.

**Tier 0 — Tokens** (the values everything references)

- ✅ Type scale · one accent · surface/status triads · 2px spacing — gated (`no-raw-hex`, `no-adhoc-surface`, `measure`).

**Tier 1 — Atoms** (close before any molecule)

1. ✅ **Timestamp** — `meta` / `inline` / `lead` (146→68 off-system).
2. 🟡 **Deadline** (`DeadlinePill`) — `pill` / `inline` done; *remaining:* prose meeting-deadlines.
3. 🟡 **Eyebrow** (`SectionLabel`) — tracking collapsed to 0.12em + `muted`/`accent` tone; *remaining:* adopt across ~131 sites + gate.
4. ◽ **Badge / status chip** — finish + gate.
5. ◽ **Avatar** (`InitialsAvatar`) — audit/close. **← blocks PersonName.**
6. ⬜ **PersonName / Identity** (name + avatar + role) — highest remaining leverage; needs Avatar. **← blocks every row/feed.**
7. ⬜ **Number / Money** (`tabular-nums`: counts, %, minutes, scores).
8. ⬜ **Heading** (page / section / card / sub — the non-eyebrow titles).

**Tier 2 — Molecules** (each unlocked only when its atoms are closed — the payoff)

9. ⬜ **Feed row** (dot + actor·verb·object + Timestamp) — needs Timestamp ✓ + PersonName. Collapses the hand-rolled feeds on overview/composer/family.
10. ⬜ **List row** (Avatar/PersonName + title + meta Timestamp + trailing) — needs PersonName + Timestamp + Badge. *The big one:* message row = person row = task row, same molecule, different data.
11. ⬜ **Record header** (Heading + Badge + DeadlinePill) — needs Heading + Badge + Deadline.
12. ⬜ **Stat / KPI card** (Eyebrow + Number + delta) — needs Eyebrow + Number.
13. ◽ **Card / FieldRow** — largely closed; confirm.

**Tier 3 — Organisms / layouts** (compositions of molecules)

14. ⬜ **Table conventions** (cell padding, header eyebrow, date/number column patterns).
15. ◽ **Page shells** (Page/PageHeader/PageBody, Columns, Panes, DetailDrawer) — exist; audit to spec.
16. ⬜ **Composed surfaces** (master-detail, list+rail, feed) — fall out once their molecules close.

**Tier 4 — System closure**

17. Wire each element's gate into the suite.
18. **Done = the every-page DOM walk returns zero off-system renders** (§8).

**Why PersonName is next:** it's the highest-frequency un-closed atom *and* it blocks the highest-value molecule (List row). Atom-first + leverage both point to it (after a quick Avatar audit, since PersonName composes Avatar).
