# Consistency Plan — one voice for type, one ruler for space

Status: **executed** · 2026-06-10 — all six phases done, gates green.
Deviations from the proposal, decided against the evidence during execution:

1. **No `variant="section"` promotions (§3.2).** All 29 hand-rolled headings —
   including every `<h2>` — turned out to be card-header bars inside `Card`
   components, not page-region titles. Everything converged to
   `variant="card"` with `as=` preserving the tag. The 20px tier stays
   reserved for true page sections; none of these were one.
2. **`*-0.5` is sanctioned, not banned (§3.5).** 85 of its 110 uses are the
   same `mt-0.5` subtitle baseline nudge — a consistently applied idiom on the
   2px grid, i.e. a pattern, not drift. The rhythm-gate ladder includes it.
3. **`TableHead` owns the table-axis recipe (§3.3).** Half the app's tables
   hand-carried the micro-caps axis treatment, half rendered the default
   body-weight header — the fork itself was the bug. The recipe moved into
   the `TableHead` primitive; per-site repetition was stripped; heatmap's raw
   `<th>`s render via `SectionLabel as="th"`.
4. **`PageBody` owns `space-y-8` (§3.5).** Rather than re-rolling each page's
   outer stack, the rhythm moved into the primitive; 45 per-page overrides
   were deleted. Tight single-group bodies override on-ladder (2/3/4).
5. **Queue's kind chip became a plain outline `Badge`** rather than an
   eyebrow-styled badge — badges look like badges everywhere.
6. **16px stays in measure.mjs's allowed font sizes (§4.5).** It is the
   inherited root default on thousands of non-text containers; only
   CardTitle's *rendered* 16px text was the violation, and that is gone.
   The full-route geometry audit passes with the histogram collapsed to
   exactly 10/12/14/16(inherited)/20/28.
Companion docs: [design-system-steward.md](design-system-steward.md) · [registry.md](registry.md) · [iteration-plan-100.md](iteration-plan-100.md)

## 0. The problem, measured

The complaint is "20 fonts, no rhythm, headers that are sometimes caps, sometimes
bold, sometimes darker or lighter than their body text." The audit confirms it, and
locates it precisely — the **tokens are fine, the adoption is the mess**:

| Symptom | Measured reality |
| --- | --- |
| Header chaos | 8 distinct hand-rolled `<h2-4>` class recipes across **21 files** (~29 sites), all variations of `text-body font-medium …` — which is *not* the declared card-heading recipe (`text-body font-semibold` in `heading.tsx:22`). Headings literally read lighter than they should, blurring into body text. |
| Caps chaos | ~27 hand-rolled `uppercase tracking-[0.12em]` eyebrows across **20 files**, bypassing `SectionLabel`; two with drifted tracking (`0.08em` in monitoring/heatmap) and one dimmed with `opacity-70` instead of the muted token. |
| Darker/lighter chaos | 1 canonical dim (`text-muted-foreground`, 641 uses ✓) **plus** 10+ ad-hoc dims: `text-muted-foreground/50`, `/60`, `opacity-50/55/70/80` — every one a unique grey that exists nowhere in the token layer. |
| No spacing rhythm | Page-level vertical stacks use **13 different `space-y-*` values** (3, 2, 8, 4, 6, 1.5, 5, 1, 10, 2.5, 0.5, 7, 3.5). Distance currently communicates nothing because every page invents its own. |
| Scale unused | `text-title` (20px) used 14×, `text-hero` (28px) 3× — the hierarchy tiers exist but pages flatten everything to 14px. |
| Adoption gap | `Heading` imported by 45 files, `SectionLabel` by 66 — out of **91 pages**. Registry says SectionLabel is "closed"; it isn't. |

So this is not a redesign. It is: **declare the canon explicitly (§1–2), migrate every
off-canon site onto it (§3), then make the gates strict enough that it can't drift
back (§4).**

---

## 1. The canon — typography

Five sizes, two weights, two colours, one caps treatment. Everything below is
already in `globals.css` / `heading.tsx` / `section.tsx`; this section just makes the
*role mapping* explicit so nobody has to guess.

### 1.1 The only five header/label treatments

Every piece of "title-ish" text on any surface must be exactly one of these. The
question to ask is **"what role is this?"**, never "what looks right here?":

| Role | Render via | Exact recipe (owned by the primitive) | Element |
| --- | --- | --- | --- |
| Page title (1 per page) | `<Heading variant="page">` | `text-hero font-semibold tracking-tight text-foreground` (28px) | h1 |
| Section title (block within a page) | `<Heading variant="section">` | `text-title font-semibold tracking-tight text-foreground` (20px) | h2 |
| Card / list-item title | `<Heading variant="card">` | `text-body font-semibold text-foreground` (14px, **semibold — not medium**) | h3 |
| Eyebrow / field term / table axis | `<SectionLabel>` (or `<SectionHeader>` for the title+count row) | `text-micro font-medium uppercase tracking-[0.12em]` + muted/accent tone (10px) | div/dt/th via `as` |
| Meta / secondary line | plain text | `text-label text-muted-foreground` (12px) | span/p |

Differentiation rules that fall out of this (the "visual cues without words"):

- **Caps means eyebrow.** Uppercase appears at exactly one size (10px), one
  tracking (0.12em), one weight (medium). If it's uppercase and 12px+, it's wrong.
- **Semibold means title.** `font-semibold` is reserved for `Heading` (and
  `Num variant="stat"`). Body and labels never exceed `font-medium`.
- **`font-bold` does not exist** in this system (0 uses today — keep it at 0).
- **Size encodes nesting depth**: 28 → 20 → 14-semibold → 10-caps. A reader can
  tell where they are in the hierarchy from size+weight alone.

### 1.2 The only two text colours (plus status)

- Primary content: `text-foreground`.
- Secondary/dimmed content: `text-muted-foreground`. **Full stop.**
- Banned for *text* dimming: `text-muted-foreground/NN`, `text-foreground/NN`,
  `opacity-*` on a text span. There is no "slightly more muted" tier; if muted
  isn't quiet enough, the content probably shouldn't be there (editorial rule).
- One sanctioned exception — **whole-element inactive state**: dimming an entire
  row/card that is disabled/inactive (e.g. an inactive person row) uses exactly
  `opacity-60`, applied to the container, never to individual text. One value,
  one meaning. (Today: `opacity-55` in admin/people, `opacity-50` in
  decision-tree — both migrate to 60.)
- Status-coloured text uses the `text-status-*-fg` triads only.

### 1.3 CardTitle is redefined, not parallel

`card.tsx` `CardTitle` currently renders `font-heading text-base leading-snug
font-medium` — a **sixth** header treatment at a size (16px) no other header uses.
Fix at the source: reimplement `CardTitle` to delegate to `Heading variant="card"`
(keeping the `size="sm"` prop as a no-op or removing it). Then drop `16` from the
allowed font-size set in `measure.mjs` once gallery references are updated.

---

## 2. The canon — spacing

Distance communicates relatedness (proximity principle). Pick **one ladder with
named rungs** so the same distance always means the same relationship:

| Rung | Value | Meaning — "things this far apart are…" |
| --- | --- | --- |
| `gap-1` (4px) | icon ↔ its label | one inseparable unit |
| `gap-1.5` (6px) | icon ↔ label, when 4px collides | same unit (use only when gap-1 visually touches) |
| `gap-2` / `space-y-2` (8px) | lines within one logical item | same item |
| `gap-3` / `space-y-3` (12px) | items within one group / content inside a card | same group |
| `gap-4` / `space-y-4` (16px) | sibling cards in a grid; groups within a card | siblings |
| `gap-6` / `space-y-6` (24px) | subsections within a section | related blocks |
| `space-y-8` (32px) | top-level sections of a page | different topics |

Hard rules:

- **Page rhythm is fixed**: every page's outermost content stack is `space-y-8`.
  Card grids are `gap-4`. This alone fixes "distance between cards" — it becomes
  the same everywhere, so deviation regains meaning.
- **Banned rungs** (every current use migrates per the table in §3.4):
  `*-5` (20px), `*-7` (28px), `*-9`, `*-10`, `*-2.5`, `*-3.5`, `*-0.5`, and any
  arbitrary `[Npx]`. (`space-y-10`'s "extra-large break" role is served by `8`;
  if a page genuinely needs a bigger break it needs a section Heading, not more
  air.)
- Card interior padding stays owned by the `Card` primitive (`gap-4`, `size="sm"`
  → `gap-3`) — pages never re-pad a card.
- `--page-gutter` / `PageBody py-8` stay as-is (already canonical).

---

## 3. Migration — exact work items

Order matters: primitives first, then sweeps, then gates. Each sweep ends with a
grep that must return **zero** — that's the done-condition, not "looks good."

### 3.1 Fix the primitives (½ day)

1. `components/ui/card.tsx` — `CardTitle` delegates to `Heading variant="card"`
   (§1.3). Verify gallery/cards + gallery/typography still render sensibly.
2. `components/ui/section.tsx` — no change needed; it's already canonical.
3. Add a `temp/` note or registry row for the `opacity-60` inactive-state rule.

### 3.2 Heading sweep — 21 files, ~29 sites (1 day)

Replace every hand-rolled `<h2|h3|h4 className="…text-body font-medium…">` with
`<Heading variant="card" as={…}>`, keeping only positioning classes (`mt-*`,
`truncate`, `max-w-prose`, `leading-*`) in `className`. Note this is an intentional
**weight change medium → semibold** — that's the fix, not a regression.

Files (from `grep -rlE '<h[2-4] className="[^"]*text-body font-medium' app`):

- app/(app)/reed/page.tsx · reed/_components/data-review.tsx
- app/(app)/manifestation/determination-form.tsx
- app/(app)/compositions/{page,threshold-confirm/page,hub-and-spoke/page,time-cursor/scrubber}.tsx
- app/(app)/composer/goal/page.tsx
- app/(app)/dashboards/{pipeline,ops,overview}/page.tsx
- app/(app)/kanban/page.tsx · queue/page.tsx · log/service/page.tsx · fba/page.tsx
- app/(app)/monitoring/aim-line/page.tsx · monitoring/[id]/page.tsx
- app/(app)/views/{board,delivery}/page.tsx · section-504/page.tsx
- app/(auth)/welcome/page.tsx

While in each file: if the "heading" is actually a section-level break (it heads a
whole page region, not a card), promote it to `variant="section"` (`text-title`,
20px) instead — this is where the unused title tier gets its life back. Judgement
call per site; expect ~⅓ of dashboard/section headers to promote.

Done-condition:
`grep -rE '<h[1-6] className="[^"]*text-(body|label|title|hero)' app --include='*.tsx' | grep -v components/ui` → 0 lines.

### 3.3 Eyebrow sweep — 20 files, ~27 sites (1 day)

Replace hand-rolled `text-micro … uppercase tracking-[…]` with `<SectionLabel>`,
using `as="th"` / `as="dt"` where the host element matters (the table-axis headers
in monitoring/heatmap, tier-review, master-detail-drawer/task-table keep their
sticky/positioning classes via `className`). Fixes rolled in:

- `monitoring/heatmap/page.tsx:85` — drifted `tracking-[0.08em]` → canonical.
- `monitoring/tier-review/page.tsx:189` — `opacity-70` dim → `tone="muted"`.
- `compositions/threshold-confirm/issue-notice.tsx:32` — status-tinted eyebrow
  (`text-status-overdue-fg`): per section.tsx's own comment, colour-inheriting
  inline labels may stay hand-rolled — but standardize its size/tracking to the
  canonical string so only the colour differs.

Files: calendar/new-event-button, manifestation/{page,determination-form},
file/page, compositions/{decision-tree,revision-diff,master-detail-drawer/task-table,threshold-confirm/issue-notice},
gallery/inputs (reference copy — keep if it's the typography spec page),
composer/goal, family/page, admin/compliance, dashboards/ops, queue, log/service,
fba, monitoring/{tier-review,heatmap,[id]}, views/calendar.

Done-condition:
`grep -rn 'uppercase' app --include='*.tsx' | grep -v components/ui | grep -v gallery/` → 0 lines.

### 3.4 Dim sweep — ~12 sites (½ day)

| Today | Becomes |
| --- | --- |
| `text-muted-foreground/50`, `/60` (calendar:272,337 · revision-diff:254) | `text-muted-foreground` |
| `opacity-80`, `opacity-70` on text spans (calendar:209 · incident-form:166 · heatmap:122 · transition:205) | `text-muted-foreground` (or drop the span's colour override entirely) |
| `opacity-55` row dim (admin/people:222) · `opacity-50` (decision-tree:300) | `opacity-60` on the container (§1.2 inactive rule) |
| `opacity-80` on chart bars (dashboards/analytics:187) | exempt — data-viz fill, not text; leave, and note the exemption in the gate |

Done-condition:
`grep -rnE 'text-(muted-)?foreground/[0-9]+|opacity-(50|55|70|80)' app --include='*.tsx' | grep -v analytics` → 0 lines.

### 3.5 Spacing sweep — mechanical remap, then judgement pass (1–1.5 days)

Mechanical remap (≈60 sites, mostly `space-y`; full off-grid count incl. padding
is ~220 — only remap the rungs below, leave on-ladder values alone):

| Banned | Replace with | Rationale |
| --- | --- | --- |
| `*-5` (20px, ~50 uses) | `*-4` inside cards, `*-6` between blocks | nearest rung by role |
| `*-7` (28px, 1 use) | `*-8` | section break |
| `*-10` (40px, 7 uses) | `*-8` | one max section break |
| `*-2.5` (10px, ~6) | `*-2` or `*-3` by role | same item vs same group |
| `*-3.5` (14px, 1) | `*-3` | |
| `*-0.5` (2px, 3) | `*-1` | |

Then the judgement pass, page by page (this is the visible payoff): every page's
outer stack → `space-y-8`; section interiors → `space-y-6`/`4` per §2; card grids
→ `gap-4`. Start with the worst offenders found in the audit — reed (`space-y-10`),
transition, fba, settings — then sweep the views/ and dashboards/ families.

Done-condition:
`grep -rnE '(gap|space-y|space-x|p[trblxy]?|m[trblxy]?)-(5|7|9|10|2\.5|3\.5|0\.5)\b' app --include='*.tsx' | grep -v components/ui` → 0 lines
(allow-list `gap-1.5` explicitly; decide `p*-5` card-interior cases by moving them onto Card-owned padding).

### 3.6 Registry truth-up (½ hr)

`registry.md` says SectionLabel is "✅ closed"; iteration-plan says "🟡 in progress."
After 3.3, make them agree (and record Heading's card-weight fix + the inactive-
opacity rule as registry entries).

---

## 4. Lock it — gate upgrades

The current gates pass while the mess exists, so the gates are under-specified.
Tighten in the same commit as each sweep (sweep first, then gate, so CI goes green
→ strict → stays green):

1. **heading-gate.mjs** — currently bans `<h*>` with `text-hero|text-title|text-body
   font-semibold`. Extend to ban **any** `<h1-6>` whose className contains a
   `text-*` size or `font-*` weight outside `components/ui/heading.tsx`. Headings
   simply may not be styled inline.
2. **section-label-gate.mjs** — currently matches only the full canonical
   signature. Extend to ban `uppercase` co-occurring with `tracking-` in any
   className outside `components/ui/` (catches drifted tracking like `0.08em`,
   which the exact-signature match deliberately misses today).
3. **New `dim-gate.mjs`** — ban `text-foreground/N`, `text-muted-foreground/N`,
   and `opacity-*` except the literal `opacity-60` and an explicit allow-list
   (analytics chart fill).
4. **New `rhythm-gate.mjs`** — ban the §3.5 spacing rungs in `app/` (regex over
   class strings; allow-list `gap-1.5` and `components/ui/`).
5. **measure.mjs** — flip from "documents allowed values" to a CI-failing check;
   shrink allowed font sizes from `[10,12,14,16,20,28]` to `[10,12,14,20,28]`
   once 3.1's CardTitle change lands.
6. Wire all gates into the same script entry the existing ones use, so one
   command (`pnpm gates` or equivalent) proves the whole canon.

---

## 5. Sequence & acceptance

| Phase | Work | Effort | Proves |
| --- | --- | --- | --- |
| 1 | §3.1 primitives + §1/§2 canon recorded in registry | ½ d | one definition per role |
| 2 | §3.2 heading sweep + gate #1 | 1 d | every title renders through Heading |
| 3 | §3.3 eyebrow sweep + gate #2 | 1 d | caps = eyebrow, exactly one treatment |
| 4 | §3.4 dim sweep + gate #3 | ½ d | two text colours, one inactive state |
| 5 | §3.5 spacing remap + rhythm pass + gates #4–5 | 1–1.5 d | distance means the same thing on every page |
| 6 | §3.6 registry truth-up + full gate run + `snapshot.mjs` before/after on overview, reed, fba, views/board | ½ d | declared = actual |

**Accept when:** all six done-condition greps return zero, all gates fail-on-drift
in CI, and a side-by-side of any two dashboard pages shows identical header
treatments and identical card/section distances without reading a single word.
