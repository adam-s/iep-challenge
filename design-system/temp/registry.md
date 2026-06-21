# Convergence registry — element closure ledger

The objective ledger the 100-iteration plan ([iteration-plan-100.md](./iteration-plan-100.md))
calls for at the end of every cycle. Each element is **closed** when (a) every
call-site instance renders through the registry primitive, (b) a machine gate
makes that monotonic (where grep-able), and (c) the change is verified in pixels,
not just HTTP 200.

`M` = global off-system render count (the metric the plan drives to 0). Run
`npm run gates` for the machine-checkable slice of `M`.

## Atoms (IT 1–50) — **phase closed**

| atom | primitive | gate | state |
|---|---|---|---|
| Heading | `heading.tsx` | `heading-gate` (STRICT: any `text-*`/`font-*` on `<h*>`) | ✅ closed — 29 `text-body font-medium` hand-rolls (21 files) converged to `<Heading variant="card">` (weight fix medium→semibold); `CardTitle` now consumes the exported `HEADING_VARIANT.card` recipe (its 16px sixth treatment deleted); old gate only caught semibold, now bans any inline type on a heading tag |
| Timestamp | `timestamp.tsx` | `datetime-gate` | ✅ closed — no inline `toLocale*`, no raw `<time>` |
| Clock icon (deadlines) | `deadline-pill.tsx` | `datetime-gate` (`AlarmClock` ban) | ✅ closed — one Clock for every deadline; 4 `AlarmClock` → `Clock` |
| SectionLabel (eyebrow) | `section.tsx` | `section-label-gate` (STRICT: any-tag ban + canonical-string scan) | ✅ closed — ~27 hand-rolled eyebrows converged: `TableHead` now owns the table-axis recipe (call-site repetition stripped from 5 table files; the medium-weight-axis fork eliminated), heatmap raw `<th>` → `SectionLabel as="th"`, field labels → `as={Label}`/`as="label"`, family Eyebrow + views-calendar (0.08em drift) → `<SectionLabel>`. Colour-VARIABLE status micro-labels stay hand-rolled by contract but the scan enforces the canonical `text-micro font-medium tracking-[0.12em]` string on every `uppercase` |
| Num | `num.tsx` | `num-gate` (window-aware) | ✅ closed — `hero` tier added; ~40 call sites across 26 files conformed; `tabular-nums` owned by `<Num>` (Badge/number-Input/typography-reference allowed) |
| Badge | `badge.tsx` | — (triad is legit multi-owner: Callout/Card/cell) | ✅ closed — primitive well-adopted; no hand-rolled status-chip drift at call sites |
| PersonName | `person-name.tsx` | — (person-vs-not is not grep-detectable) | ✅ audited — 40 candidate `.name` renders classified; identity-token residue conformed (eligibility student+evaluator, matters member+case-manager, split-view list, mail recipient+contact). Page-title names correctly stay `<Heading>`; keys/prose/file/probe/building/assessment names correctly left |
| DeadlinePill | `deadline-pill.tsx` | `datetime-gate` (`AlarmClock`) | ✅ closed — ops days-out indicator → `<DeadlinePill variant="inline">`; `due` remains a display string (strict typing deferred to deadline-row molecule) |

## Molecules (IT 51–77) — **in progress**

| molecule | primitive | gate | state |
|---|---|---|---|
| List-row | `row.tsx` | `molecule-gate` (`border-l-2 …-transparent` rail) | ✅ closed — split-view + people hand-rolled rows → `<Row asChild>`; gate green |
| Feed-row | `activity-feed.tsx` | — | ✅ mature — composes PersonName+SectionLabel+Timestamp; adopted (students/[id], profile, matters/[id]); no hand-rolled feed drift found |
| Stat-card | `stat-card.tsx` | — | ✅ closed — StatCard extended (`tone` colors the value, `icon`/`sub`/`accent`); **every** hand-rolled KPI tile converged (overview satellites, queue digest, monitoring summary, due-process dl/dd) and the 4 local helpers deleted. Dashboard HeroCard is a single unique surface (nothing to be consistent *with*) |
| Record-header | `record-header.tsx` | single precedent (one component) | ✅ closed — extracted `<RecordHeader>` (avatar · back-link · title · inline status · meta · right-aligned actions+deadline · children). students/[id], matters/[id], families/[id], **and monitoring/[id]** all route through it; monitoring's drift (breadcrumb + accent eyebrow, no back-link) reconciled — now the standard crown (`← Monitoring` back-link, status `Badge tone="ok"`, badge-row meta, `Run a probe` action). Dead imports pruned. Pixels verified on all four |
| Deadline-row | `deadline-pill.tsx` + `row.tsx` | — | ◑ audited — `<DeadlinePill>` is the shared atom across queue/dashboards/record headers; the row layout around it varies by surface (rail item vs card footer vs header). `DeadlinePill.due` strict-typing (kill free-text) is the open item here |
| Card | `card.tsx` | — | ✅ closed — **hairline + tone normalized to the canonical `border border-border` token** (was the outlier on `ring-1 ring-foreground/10`, a visibly different light-mode hairline), so every card matches inputs/separators/rows; `asChild` added; 11 hand-rolled surfaces (8 panels + 3 link tiles) converged to `<Card>`. Remaining `border border-border bg-card` are different concepts — semantic `<section>`, popover dropdowns, `<details>`, gallery demo boxes — already visually identical via the shared token |

## Organisms (IT 78–88) — **partial**

- **Page shells** — ◑ audited: **41/51** top-level pages route their title through
  `<PageHeader>`. The 10 exceptions are all intentional, not drift: immersive
  workspaces (wizard, focus-mode, composer ×3, probe), family-voice rooms
  (family ×3), and the profile account-card (cover banner + overlapping avatar).
  Same room-type → same shell holds.
- **Stat-card convergence** — ☐ NEXT: dashboards (overview satellite tiles, queue,
  monitoring, due-process) hand-roll KPI tiles that are the same concept as
  `<StatCard>`. Converging needs StatCard to grow an `icon` + `sub` + value-`tone`;
  cross-surface (profile/gallery/logs use StatCard) so it's a deliberate cycle.
- **Table conventions · compositions parity · gallery parity** — ☐ not started.
  Note: 2 decision-tree branch-label chips deferred here from the Badge atom.

## Convergence (IT 89–100) — **partial**

- Full-route snapshot sweep run against all 60+ routes: **overflow 0**, no
  regression from the atom/molecule conformance (serves as the IT-89 visual scan).
- Per-element source scans drove the machine-checkable `M` to **0** for every
  gated atom + the list-row molecule.
- Persona walks (IT 94–98) and the strict source/DOM residue audit for the
  remaining molecules/organisms: not yet run.

## Tokens & rhythm (consistency-plan, 2026-06-10)

- **Text dimming** — ONE treatment: `text-muted-foreground`. `dim-gate` bans
  `text-(muted-)foreground/N` and all `opacity-*` on surfaces except `0/100`
  (visibility toggles) and **`opacity-60`, the single whole-element
  inactive/disabled dim** (admin-people inactive rows, decision-tree unwalked
  branches). Data-viz fills (`bg-current opacity-80` chart bars) allow-listed.
- **Spacing ladder** — `rhythm-gate` bans off-ladder rungs (5/7/9/10/2.5/3.5)
  and arbitrary `[Npx]` spacing. Ladder: 1/1.5 icon↔label · 2 same item ·
  3 same group · 4 sibling cards/groups · 6 subsections · 8 page sections.
  ~240 off-ladder sites remapped (px-5→px-4 aligns hand-rolled card headers
  with the Card gutter; 2.5→2 aligns row padding with the Table primitive).
  **0.5 (2px) is sanctioned** as the baseline micro-nudge — 85 consistent
  `mt-0.5` subtitle uses are a pattern, not drift (plan §3.5 amended).
- **Page rhythm** — `PageBody` now owns `space-y-8`; 45 hand-rolled per-page
  `space-y-{5,6,8,10}` stacks normalized to the default. Deliberate tight
  bodies (home list, caseloads tabs, compliance heatmap) override on-ladder.

## Gate suite

`package.json` → `npm run gates` runs: `heading-gate`, `datetime-gate`,
`section-label-gate`, `num-gate`, `molecule-gate`, `dim-gate`, `rhythm-gate`,
`no-adhoc-surface`, `no-raw-hex`. All green as of this writing.
`measure.mjs` (server-required) asserts the rendered geometry: 2px spacing
grid, editorial font sizes, header/body alignment, full-width pages.
