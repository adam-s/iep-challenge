# The 100-iteration convergence plan — element-first, cross-section random sampling

> **Why not section-by-section.** Closing one section's pages at a time produces a *local*
> precedent: the section looks internally consistent, but a section worked later reaches its
> own different local optimum, and the two never match. That is steward §6's **local
> optimization** anti-pattern ("make it look right in one surface at the cost of global
> sameness") and §0's root cause ("the model optimizes the local frame over the global one").
>
> **The fix — randomize the page sample, fix the element.** Each iteration closes (more of)
> **one element**, but always across a **diverse sample of pages drawn from unrelated
> sections**. Because the element's instances from comms, monitoring, admin, and family land
> on the bench *together*, they are reconciled to **one** precedent — not one-per-section.
> Over the run every page is visited many times under different element foci, and every visit
> also opportunistically cleans any other open atom it sees. The whole app converges *evenly*,
> never one section ahead of the rest.

> **The unit of every iteration (all 100):**
> 1. **DRAW** the page sample (the rotation rule below) — 4 pages, 4 different sections.
> 2. **MAP** the in-focus element across those pages (style · format · placement · ornaments). DOM walk, not grep.
> 3. **RECONCILE** to one precedent and **CONFORM** every instance through the registry primitive; delete the hand-rolled version (delete > rewrite > adapt). Subtraction Pass on every ornament. *Also fix any other open atom you pass on these pages — every visit cleans.*
> 4. **VERIFY** by re-walking the pages + snapshot JPEG. Pixels are the proof, not HTTP 200.
> 5. **REGISTER + COMMIT** — update `registry.md`; one commit, typecheck green.

---

## The sampling rule (diverse, reproducible, coverage-guaranteed)

True random risks leaving pages untouched. This rule gives random's *goal* — maximal
cross-section spread every iteration — **with** guaranteed full coverage.

**Sections** (index → letter → pages, used as a round-robin queue each):

| idx | sec | pages (cursor order) |
|---|---|---|
| 0 | **H** home/dash | home `/` · queue · dashboards/overview · dashboards/ops · dashboards/analytics · dashboards/pipeline |
| 1 | **R** records | students/[id] · matters · matters/[id] · families/[id] · people · profile |
| 2 | **F** family | family · family/consents · family/meeting-prep |
| 3 | **C** comms | mail · chat |
| 4 | **W** composer | composer · composer/goal · composer/progress-note |
| 5 | **E** eval | eligibility · fba · reed · manifestation · section-504 · transition |
| 6 | **M** monitoring | monitoring · monitoring/[id] · aim-line · heatmap · probe · tier-review |
| 7 | **L** logging | log/behavior · log/service |
| 8 | **A** admin | admin/caseloads · admin/compliance · admin/due-process |
| 9 | **S** utility | settings · forms · files · file · kanban · calendar |
| 10 | **X** compositions | compositions · decision-tree · focus-mode · hub-and-spoke · master-detail-drawer · revision-diff · split-view · threshold-confirm · time-cursor · wizard |
| 11 | **G** gallery | gallery · badges · buttons · cards · data-display · feedback · foundations · inputs · layout · navigation · overlays · typography |

**Section pick for iteration n** (let i = n−1): the four sections at indices
**i, i+1, i+4, i+9 (mod 12)**. The offsets `{0,1,4,9}` keep the four sections spread, and
the whole set shifts by one each iteration so **the groupings never repeat the same cluster**
— H is sampled beside R/W/S one round, beside C/W/L the next. The 12 resulting mixes:

| (n−1) mod 12 | section mix |
|---|---|
| 0 | H · R · W · S |
| 1 | R · F · E · X |
| 2 | F · C · M · G |
| 3 | C · W · L · H |
| 4 | W · E · A · R |
| 5 | E · M · S · F |
| 6 | M · L · X · C |
| 7 | L · A · G · W |
| 8 | A · S · H · E |
| 9 | S · X · R · M |
| 10 | X · G · F · L |
| 11 | G · H · C · A |

**Page within a section:** take the **next page in that section's cursor** (wrap at the end).
Small sections (comms, logging) wrap fast and get revisited often — fine, they are
high-traffic; large sections (gallery) get fewer passes — the IT 89 full scan catches any gap.

**Element focus** desyncs from the section period on purpose. Atom focus runs a **7-cycle**
against the **12** section mixes (gcd = 1), so each element lands on **every** section mix over
the run — no element is ever closed against one fixed set of sections.

- **Atom 7-cycle** (IT 2–49): `Heading · Timestamp · PersonName · Eyebrow · Num · Badge · DeadlinePill`
- **Molecule 7-cycle** (IT 51–76): `List-row · Feed-row · List-row · Record-header · Stat-card · Deadline-row · Card` (List-row double-weighted — the big payoff)

---

## Worked example — the first rotation (IT 1–12), pages resolved by cursor

| IT | element | drawn pages (4 sections) |
|---|---|---|
| 1 | **Avatar** (foundation, whole-app — blocks PersonName) | audit every avatar render → `initials-avatar.tsx` |
| 2 | Heading | students/[id] · family · eligibility · compositions |
| 3 | Timestamp | family/consents · mail · monitoring · gallery |
| 4 | PersonName | chat · composer · log/behavior · home `/` |
| 5 | Eyebrow | composer/goal · fba · admin/caseloads · matters |
| 6 | Num | reed · monitoring/[id] · settings · family/meeting-prep |
| 7 | Badge | aim-line · log/service · decision-tree · mail (wrap) |
| 8 | DeadlinePill | log/behavior (wrap) · admin/compliance · gallery/badges · composer/progress-note |
| 9 | Heading | admin/due-process · forms · queue · manifestation |
| 10 | Timestamp | files · focus-mode · matters/[id] · heatmap |
| 11 | PersonName | hub-and-spoke · gallery/buttons · family (wrap) · log/service (wrap) |
| 12 | Eyebrow | gallery/cards · overview · chat · admin/caseloads (wrap) |

After IT 12 every section has been sampled; the cursors advance and the mixes repeat with
fresh pages. Each element keeps reappearing on new, unrelated page mixes until it is closed.

---

## The 100 iterations

Element focus per iteration (pages = the section mix for `(n−1) mod 12`, next-in-cursor):

**Foundation + Atoms (IT 1–50)** — close the atoms across diverse samples; gate at the end.

| IT | focus | IT | focus | IT | focus |
|---|---|---|---|---|---|
| 1 | **Avatar** (whole-app) | 18 | PersonName | 35 | Badge |
| 2 | Heading | 19 | Eyebrow | 36 | DeadlinePill |
| 3 | Timestamp | 20 | Num | 37 | Heading |
| 4 | PersonName | 21 | Badge | 38 | Timestamp |
| 5 | Eyebrow | 22 | DeadlinePill | 39 | PersonName |
| 6 | Num | 23 | Heading | 40 | Eyebrow |
| 7 | Badge | 24 | Timestamp | 41 | Num |
| 8 | DeadlinePill | 25 | PersonName | 42 | Badge |
| 9 | Heading | 26 | Eyebrow | 43 | DeadlinePill |
| 10 | Timestamp | 27 | Num | 44 | Heading |
| 11 | PersonName | 28 | Badge | 45 | Timestamp |
| 12 | Eyebrow | 29 | DeadlinePill | 46 | PersonName |
| 13 | Num | 30 | Heading | 47 | Eyebrow |
| 14 | Badge | 31 | Timestamp | 48 | Num |
| 15 | DeadlinePill | 32 | PersonName | 49 | Badge |
| 16 | Heading | 33 | Eyebrow | 50 | **ATOM GATE** — wire `datetime-gate` · `no-adhoc-surface` · heading-tag ban · `tabular-nums`-outside-`num.tsx` ban · PersonName `data-component` audit. Also: typed `DeadlinePill.due` (kill free-text). |
| 17 | Timestamp | 34 | Num | | |

**Molecules (IT 51–77)** — atoms closed ⇒ molecules collapse; call sites pass data, not layout.

| IT | focus | IT | focus | IT | focus |
|---|---|---|---|---|---|
| 51 | List-row | 60 | List-row | 69 | Stat-card |
| 52 | Feed-row | 61 | Record-header | 70 | Deadline-row |
| 53 | List-row | 62 | Stat-card | 71 | Card |
| 54 | Record-header | 63 | Deadline-row | 72 | List-row |
| 55 | Stat-card | 64 | Card | 73 | Feed-row |
| 56 | Deadline-row | 65 | List-row | 74 | List-row |
| 57 | Card | 66 | Feed-row | 75 | Record-header |
| 58 | List-row | 67 | List-row | 76 | Stat-card |
| 59 | Feed-row | 68 | Record-header | 77 | **MOLECULE GATE** — ban hand-rolled row/feed/header/card signatures. |

**Organisms (IT 78–88)** — compositions of molecules + the reference surfaces.

| IT | focus |
|---|---|
| 78 | Table conventions (cell padding · header eyebrow · date/number columns) |
| 79 | Page shells (`Page`/`PageHeader`/`PageBody`/`Columns`/`Panes`/`DetailDrawer`) |
| 80 | Table conventions (next mix) |
| 81 | Page shells (next mix) |
| 82 | Table conventions (next mix) |
| 83 | Page shells (next mix) |
| 84 | **Compositions parity** — `compositions/*` conform to atoms+molecules |
| 85 | **Gallery parity** — `gallery/*` showcase must match the shipped primitives exactly |
| 86 | Compositions parity (remaining) |
| 87 | Gallery parity (remaining) |
| 88 | **ORGANISM GATE** — table/shell signature bans wired |

**Convergence to M = 0 (IT 89–100)** — whole-app, no rotation.

| IT | focus |
|---|---|
| 89 | **Full signature DOM scan** — all 63 routes; list every remaining off-spec Timestamp/Badge/Num/DeadlinePill/Card |
| 90 | Fix scan residue — heaviest pages first |
| 91 | Fix scan residue — tail → signature **M = 0** |
| 92 | **Plain-text source audit** — enumerate every PersonName/Heading/Eyebrow template; role-classify (person vs file/probe/eval; content vs page-title); record exclusions |
| 93 | Fix plain-text residue — unwrapped person-content names, headings, eyebrows |
| 94 | Persona walk — **case manager (Casey Liu)**; fix any drift seen in the flow |
| 95 | Persona walk — **parent (Pat Rivera)** |
| 96 | Persona walk — **evaluator (Dr. Priya Chen)** |
| 97 | Persona walk — **SPED teacher (Sam Davies)** |
| 98 | Persona walk — **administrator (Avery Singh)** |
| 99 | **Wire every gate into the suite**; final full DOM walk + source audit → confirm 0 |
| 100 | **Closure** — `registry.md` all ✅; verdict captured |

---

## Why this converges *evenly* (the math)

Let **M** = global off-system render count (DOM scan) + plain-text audit residue. An atom
iteration drives its element's instances toward the single precedent across a *cross-section*
sample, so the precedent is global from the first pass; the 7-vs-12 desync guarantees each
element meets **every** section mix before IT 49. Opportunistic cleanup on every visit means
M falls on pages the iteration didn't even target. The **gates at IT 50 / 77 / 88 / 99** make
each drop monotonic — a closed element cannot reopen. Molecules (51–77) close only after their
atoms, so they can't inherit drift; organisms (78–88) after their molecules. Convergence
(89–100) scans the residue to zero and proves it persona-by-persona. M is non-increasing and
hits 0 by IT 100 — and because every iteration sampled across sections, **no section arrives
at the finish looking unlike the others.**
