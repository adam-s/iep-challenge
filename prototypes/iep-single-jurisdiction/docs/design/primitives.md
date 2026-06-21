# Primitives — IEP case-management

This is the single source of truth for the named component grammar in `prototypes/iep-case-management/`. The barrel export is the canonical implementation list: if it is not exported from [index.ts](../../prototypes/iep-case-management/src/components/primitives/index.ts), route authors should not treat it as a primitive.

The primitive set is organized by **problem shape**, not by visual shape. Every primitive maps its visible content into this slot order:

`status -> subject -> context -> time/state -> action -> evidence`

If a component cannot explain which slots it owns, it is layout support, not a semantic primitive.

Visual decisions — color, type, radius, spacing, elevation, density, state styling — are owned exclusively by primitives. Routes only compose. The rule and its vocabulary live in [visual-contract.md](./visual-contract.md); the lint rule `no-route-visual-utilities` enforces it.

## Primitive Families

| Family | User decision | Primary analog | Allowed composition |
|---|---|---|---|
| Stewardship board | What needs attention first? | ED track board + outpatient panel management | `PageShell`, `CareGapCard`, `ActionRow`, `TrackBoardRow`, `TrustSignal` |
| Student plan workspace | What is true for this student, and what changed? | long-term-care resident view + ICU dashboard | `StudentHeaderBar`, `HeaderTabs`, `VitalsTrendStrip`, `ProblemList`, `OutstandingOrdersPanel`, `JustificationTrail` |
| Formal change / evidence workflow | Can I approve, send, document, or defend this? | GitHub PR + clinical verification | `PrCreationShell`, `DecisionRail`, `DisclosureCard`, `PrReviewersList`, `EvidenceTable`, `WorkflowForm` |

## Canonical Set

The current implementation has mature primitives plus a few newly sanctioned contracts. New contracts should be added here before route authors invent local chrome.

| Primitive | Origin (paradigm.md) | One sentence |
|---|---|---|
| **[ActionRow](#actionrow)** | ED / task-board | One dense row per non-student work item: state, subject, context, time, one verb. |
| **[TrackBoardRow](#trackboardrow)** | ED EHR | One dense row per student: acuity dot, identity, primary signal, LOS, one inline verb. |
| **[EntityLookupRow](#entitylookuprow)** | Salesforce / roster search | Two-line identity-safe row for selecting a student or entity. |
| **[CareGapCard](#caregapcard)** | Outpatient panel management | "X due (last completed Y ago) [Action]" — a gap framed as a verb, not a count. |
| **[StudentHeaderBar](#studentheaderbar)** | Inpatient EHR | Persistent identity strip across every sub-route on a student. |
| **[HeaderTabs](#headertabs)** | (Our extension) | Path-aware tab nav rendered inside `StudentHeaderBar`. |
| **[VitalsTrendStrip](#vitalstrendstrip)** | ICU + outpatient | Per-goal sparkline + target line + capture-cadence status. |
| **[ProblemList](#problemlist)** | Universal EHR | Short prioritized list of active concerns — read-only. |
| **[OutstandingOrdersPanel](#outstandingorderspanel)** | Inpatient | "Things I asked for and haven't heard back" — placed orders, pending acknowledgements. |
| **[JustificationTrail](#justificationtrail)** | (Our extension; paradigm's woven systems) | "Why can I see this?" rendered in entity language, never graph language. |
| **[PrCreationShell](#prcreationshell)** | GitHub PR creation | Two-column form + sticky right rail (checks + reviewer + flags) + sticky bottom status box. |
| **[PrReviewersList](#prreviewerslist)** | GitHub PR reviewers | One dense row per reviewer with status pill + inline action. |
| **[DisclosureCard](#disclosurecard)** | (Our composition) | Three-layer progressive disclosure: summary → context → verbatim citation. |
| **[PersonaSwitcher](#personaswitcher)** | (Our extension; rights-graph affordance) | Cookie-driven persona swap, grouped by kind, lives at the bottom of the sidebar. |
| **WorkflowForm** | Wizard/form system | Shared field/action/error/pending grammar for workflow input. |
| **ChecklistEditor** | MDS / structured assessment | Reusable decision checklist with rationale and evidence slots. |
| **EvidenceTable** | Audit / compliance | Dense admin/compliance evidence rows where legal references are appropriate. |
| **DocumentSection** | Formal document | Print/static document hierarchy for IEP, PWN, ARD packet, progress report. |

`PageHeader`, `StatusPill`, and `Card` are support components. `Card` is layout-only; it is not a semantic answer to a route design problem.

If you can't pick one for a surface you're designing, you don't yet understand what the surface is for.

---

## Visual atoms

These are the building blocks the semantic primitives above (and route code, when no semantic primitive fits) compose. They are the **only** way to apply typography, contain content in a framed surface, lay out structured key/value details, place action pairs, or render form controls. Routes never style these inputs by hand.

| Atom | Owns | Used by |
|---|---|---|
| `Heading` (level 1–4) | the type ramp + heading element | `PageHeader`, `Section`, route bodies |
| `Body` / `Caption` / `Micro` | body / label / micro text tones | everywhere descriptive copy is needed |
| `Eyebrow` | the small uppercase eyebrow over a title | `PageHeader`, `Section`, `CardHeader` |
| `Label` | visible field label | `WorkflowField` and any ad-hoc labeled group |
| `Panel` | the canonical framed surface — radius, border, surface bg | quiet sections that don't need a `Card` title slot |
| `Section` | `Panel` + a header slot (`eyebrow` + `title` + `description` + `action`) | every "title row + body" surface inside a page |
| `KeyValue` / `DefinitionList` | the `<dt>/<dd>` row pattern | student detail, IEP detail, evaluation detail, PWN review |
| `ActionPair` | primary + optional secondary action layout | every surface with a pair of action buttons |
| `TextField` / `TextAreaField` / `SelectField` | native form-control styling (radius, border, padding, focus, invalid, disabled) | every text/area/select input across the app |
| `RadioGroupField` / `CheckboxGroupField` | row treatment for choice options | consent forms, RSVP, manifest outcome, supplement checklists |

The visual contract — the exhaustive token vocabulary and the list of utilities forbidden in route files — lives in [visual-contract.md](./visual-contract.md). The lint rule `no-route-visual-utilities` enforces it.

---

## ActionRow

Work-queue pattern. Use when the row represents a task, obligation, meeting, document, or decision rather than a student identity record.

### Props

```ts
type ActionRowTone = "critical" | "warning" | "ready" | "passing" | "neutral";

interface ActionRowProps {
  tone: ActionRowTone;
  statusLabel?: string;
  subject: string;
  context?: string;
  timeState?: string;
  href: string;
  actionLabel?: string;
  layout?: "queue" | "stacked";
}
```

### Rules

- **One work item, one verb.** If the row needs nested buttons, it is not an `ActionRow`.
- **Not student identity.** If the row's primary job is safe student selection, use `EntityLookupRow`. If it is a student on an acuity board, use `TrackBoardRow`.
- **Time/state earns a slot.** Due dates, countdowns, and current machine state should not be buried in context copy.
- **Layout follows container width.** Use `queue` for full-width lists; use `stacked` inside kanban lanes or narrow cards so the subject stays readable.
- **Whole row navigates.** The action label names the destination honestly.

### Where it lands
- `/evaluations` pipeline rows.
- `/ards` meeting rows when the row is meeting-centered.
- `/discipline` MDR / IAES / restraint rows.
- Persona home queues whose rows are work items, not student records.

---

## EntityLookupRow

Roster/search pattern. Use when the user's job is selecting the right person or object safely.

### Props

```ts
interface EntityLookupRowProps {
  name: string;
  details?: string[];
  statusLabel?: string;
  statusTone?: StatusPillTone;
  href: string;
  actionLabel?: string;
}
```

### Rules

- **Two-line identity is allowed.** Grade, school, legal name, and owner context reduce wrong-student risk.
- **Status is secondary.** Plan status helps disambiguate; it must not compete with the name.
- **No legal/internals.** Do not show graph predicates, OBL IDs, or citations in lookup rows.
- **Whole row navigates.** No nested interactive controls.

### Where it lands
- `/students` roster and search results.
- Future person/team lookup surfaces.

---

## WorkflowForm

Workflow/form pattern. Use when a surface asks the user to enter, confirm, or submit structured information.

### Props

```ts
type WorkflowFormStatus = "idle" | "pending" | "success" | "error";

interface WorkflowFormProps {
  title?: string;
  description?: string;
  children: React.ReactNode;
  error?: string | null;
  success?: string | null;
  status?: WorkflowFormStatus;
  actions?: React.ReactNode;
}
```

### Rules

- **Labels are visible.** Placeholder text is never the only label.
- **Pending state is local.** Disable the affected form, not the entire page.
- **Errors stay near the decision.** Show global error near actions and field error near the affected field when known.
- **Choice buttons are not tabs.** Radio-card groups must look like form controls, not navigation.

### Where it lands
- `/family/records`
- `/admin/surrogate/new`
- `/ards/:id/minutes`
- `/ards/:id/invitations`
- `/evaluations/:id/reed`
- `/students/:id/transfer`
- Revealed return/sign panels in `/pwn/:id` and `/discipline/:id`

---

## ChecklistEditor

Structured-assessment pattern. Use for checklists where each item can carry a decision, rationale, and evidence.

### Props

```ts
interface ChecklistEditorRow {
  id: string;
  label: string;
  description?: string;
  statusLabel?: string;
  statusTone?: StatusPillTone;
  control?: React.ReactNode;
  rationale?: React.ReactNode;
  evidence?: React.ReactNode;
}

interface ChecklistEditorProps {
  title?: string;
  description?: string;
  rows: ChecklistEditorRow[];
  emptyLabel?: string;
}
```

### Rules

- **Legal citations are evidence.** Do not put citations in the item label.
- **Rationale has a consistent place.** Every checklist editor should reserve the same visual zone for rationale/evidence.
- **Status is semantic.** Considered, included, required, exempted, and missing states map to the shared status tones.

### Where it lands
- `/evaluations/:id/reed`
- `/students/:id/transition`
- `/ieps/:id/autism-supplement`
- `/ieps/:id/vi-supplement`

---

## EvidenceTable

Audit/compliance pattern. Use where the task is comparison, proof, or drill-down evidence.

### Props

```ts
interface EvidenceTableColumn<Row> {
  key: string;
  header: string;
  render: (row: Row) => React.ReactNode;
}

interface EvidenceTableProps<Row> {
  caption?: string;
  columns: Array<EvidenceTableColumn<Row>>;
  rows: Row[];
  getRowKey: (row: Row, index: number) => string;
  emptyLabel?: string;
}
```

### Rules

- **Admin/compliance voice only.** OBL IDs and citations are acceptable here; they are not default daily-work copy.
- **Counts must drill.** Every compliance count that appears above an evidence table must lead to the evidence rows.
- **Dense is allowed.** Evidence rows optimize for audit comparison, not the emotional hierarchy of a task queue.

### Where it lands
- `/compliance`
- `/admin/disclosures/:studentId`
- Family disclosure log with a lighter column set

---

## DocumentSection

Print/document pattern. Use for static formal outputs, not interactive app pages.

### Subcomponents

```ts
DocumentSection
DocumentField
DocumentList
DocumentCitation
```

### Rules

- **No app chrome.** Print routes should not include sidebar, persona switcher, dev clock, or interactive action styling.
- **Black ink first.** Document hierarchy uses print-safe typography and borders.
- **Citations are provenance.** They appear as document citations/footnotes, not badges.

### Where it lands
- `/ieps/:id/print`
- `/pwn/:id/print`
- `/ards/:id/packet`
- `/ieps/:id/progress-report/print`

---

## TrackBoardRow

ED-EHR pattern. One dense row per student with acuity dot + name + identity + primary signal + LOS + one inline verb. Used on acuity/stewardship boards like `/` and ARD/discipline boards when the row is student-centered.

### Props

```ts
type Acuity = "ok" | "warning" | "overdue" | "info";

interface TrackBoardRowProps {
  name: string;
  identifier?: string;     // "Grade 8 · Northbrook Middle"
  acuity: Acuity;
  primarySignal: string;   // "Annual review due Apr 26"
  los?: string;            // "5 school days late"
  href: string;
  verb?: string;           // default "Open"
}
```

### Rules

- **One row per student**, never one row per signal. If a student has both an overdue review and a missing notice, the row surfaces the *worst* signal; the others appear when the user drills in.
- **Acuity is rare.** A track board with everything red has lost its signal. `overdue` should be < 15% of rows on a healthy roster; if it's higher, the data is the bug, not the styling.
- **The whole row is a `<Link>` to `href`.** The verb is read for affordance; the destination is the contract. No nested interactives.
- **Acuity is encoded twice**: status dot on the left + color rail along the row's left edge. Color alone never carries severity (a11y).

### Where it lands
- `/` — case manager / sped teacher / evaluator caseload.
- `/students` — alphabetical roster (acuity = "info" by default; severity is the home page's job).

---

## CareGapCard

Outpatient panel-management pattern. The headline above a denser queue: *"3 annual reviews overdue (oldest: Maya, Apr 26) — Triage all →"*. Frames the obligation as a gap + verb, not a count.

### Props

```ts
type CareGapStatus = "ok" | "warning" | "overdue" | "info";

interface CareGapCardProps {
  headline: string;        // "3 annual reviews overdue"
  detail?: string;         // "Oldest: Maya, due Apr 26"
  status: CareGapStatus;
  action: { label: string; href: string };
}
```

### Rules

- **At most 3 per surface, side-by-side.** More than 3 and the surface is enumerating, not recommending. If you have 5 gaps, the home page is the problem, not the count.
- **Status drives the left rail** (3 px) and the verb-link tint. Card surface stays neutral (`bg-bg-surface`). A wall of these must not read like a Christmas tree.
- **The verb is the action**, not a tab name. "Triage all" / "Resend" / "Open compliance" — verbs the user reads literally.
- **Every CareGapCard drills.** No `href`-less variant. Gaps without a destination are decorative numbers.

### Where it lands
- `/` (home) — headline above the track board.
- `/admin` — district care-gap row.
- `/compliance` — obligation rollup.

---

## StudentHeaderBar

Inpatient-EHR pattern. Sticky strip at the top of every route under `/students/[id]/*` and `/ieps/[id]/*`. Mounted from the **layout**, not the page — so the student is never lost as the body changes.

### Props

```ts
interface StudentHeaderBarProps {
  name: string;
  subtitle?: string;
  gradeLevel?: string | null;
  schoolName?: string | null;
  primaryLanguage?: string;       // ISO 639-1
  planStatus?: string;            // "Active · v1 · effective Jan 2025"
  alerts?: Array<{
    kind: "overdue" | "warning" | "info";
    label: string;
  }>;
  tabs?: Array<{ href: string; label: string }>;
}
```

### Rules

- **Mounted in `layout.tsx`**, never in `page.tsx`. The layout controls what stays constant; the page controls what changes. Putting it in the page means it re-renders and flickers on sub-tab navigation.
- **Plan-status pill** carries the version + effective date in compact form. A non-effective version surfaces as a warning alert ("Plan is draft — not the effective version"), not as a hidden detail.
- **Alerts are rare** — ≤ 2 per student in normal operation. "Annual review overdue" + "Spanish translation required" is a busy header that still reads cleanly. Three alerts means the data layer is screaming and the header is too compressed.
- **Language chip only renders when `primaryLanguage !== "en"`.** English is the default; surfacing it as a chip on every student adds noise.

### Where it lands
- `/students/[id]/layout.tsx` — root of the student route group.
- `/ieps/[id]/layout.tsx` — IEP detail (resolves the student from the version).

---

## HeaderTabs

Path-aware tab nav. Lives inside `StudentHeaderBar`. Active state derives from `usePathname()` so the layout doesn't have to track which sub-route is rendered.

### Props

```ts
interface HeaderTabsProps {
  tabs: Array<{ href: string; label: string }>;
}
```

### Rules

- **Client component** (`"use client"`). The hook is the whole reason for the split.
- **Prefix-match for deeper routes**, exact-match for shallow ones. `/ieps/abc` matches the Current IEP tab; `/ieps/abc/notify` matches the Notify tab, not Current IEP. See `pathnameMatches()` for the rule.
- **No more than 4 tabs.** Five tabs in a header is a sign the sub-routes belong somewhere else.

### Where it lands
- Inside [`StudentHeaderBar`](../../prototypes/iep-case-management/src/components/primitives/StudentHeaderBar.tsx) — never used standalone.

---

## VitalsTrendStrip

ICU + outpatient pattern. Compact horizontal sparkline (when values parse as numbers) or sequence of value chips (when they don't), plus optional target overlay and a right-edge cadence pill (overdue / warning / ok based on days-since-last-capture).

### Props

```ts
type TrendStatus = "ok" | "warning" | "overdue" | "info";

interface VitalsTrendStripProps {
  points: Array<{ capturedAt: string; value: string | null }>;
  target?: string | null;
  daysSinceLastCapture?: number | null;
  status?: TrendStatus;
}
```

### Rules

- **Up to ~8 points** so the strip stays narrow enough to live inside a card.
- **Try-to-number first.** Most rubric values parse as numbers ("82%", "3/5", "78"). When they all parse, render an SVG sparkline. When any don't, render the last 5 values as chips.
- **Status is cadence-driven**, not value-driven. A goal hitting target with stale data is *warning* (cadence broken); a goal missing target with fresh data is *info* (cadence fine, performance is a separate concern).
- **Endpoint dot** marks the most recent measurement — the eye anchors there.

### Where it lands
- Per-goal cards on `/students/[id]`.
- Per-goal cards on `/ieps/[id]` and `/ieps/[id]/progress-report`.

---

## ProblemList

Universal-EHR pattern. Short prioritized list of active concerns about an entity. Read-only. Ordered by severity.

### Props

```ts
type ProblemStatus = "ok" | "warning" | "overdue" | "info";

interface ProblemListProps {
  items: Array<{
    headline: string;
    status: ProblemStatus;
    detail?: string;
  }>;
  heading?: string;        // default "Active concerns"
  emptyLabel?: string;     // default "Nothing active."
}
```

### Rules

- **Read-only.** No actions on rows. If a concern needs an action, the row links via wrapping component, but the list *itself* is summary.
- **Empty state has its own copy** — never an absent panel. Quiet "Nothing active." beats a blank rail.
- **Sort by severity**, not alphabetical. Overdue → warning → info → ok.

### Where it lands
- Right rail on `/students/[id]`.

---

## OutstandingOrdersPanel

Inpatient pattern. Distinct from ProblemList: that's *concerns about the entity*; this is *things I asked for and haven't heard back*. Each row carries a "placed" timestamp and an optional inline action.

### Props

```ts
type OrderStatus = "info" | "warning" | "overdue";

interface OrderItem {
  headline: string;
  placedAt?: string | Date;
  detail?: string;
  status: OrderStatus;
  href?: string;
  action?: { label: string; href: string };
}

interface OutstandingOrdersPanelProps {
  items: OrderItem[];
  heading?: string;
  emptyLabel?: string;
}
```

### Rules

- **Relative "placed" timestamps** at the row level — "5 days ago" / "Apr 3" depending on age. Past 30 days, roll to month-day.
- **Whole row clickable** when `href` is set; inline `action` is for the secondary verb (typically "Resend"). When both are present, the inline action's `onClick` calls `stopPropagation` so the row link doesn't fire.
- **Client component** (`"use client"`) because the inline action needs `onClick`.

### Where it lands
- Right rail on `/ieps/[id]` — pending implementer acknowledgements.

---

## JustificationTrail

Our extension; the paradigm's rights-graph affordance made concrete. Renders the edge-derived reason in entity language, never graph language. Lives in the right rail of every protected view.

### Props

```ts
interface JustificationTrailProps {
  actorName: string;
  predicateLabel: string;     // "case manager", "providing speech services", "parent"
  subjectName: string;
  basis?: string;             // "Assigned Aug 14, 2024 by district admin"
  manageHref?: string;        // optional "Edit permissions →" link
}
```

### Rules

- **Predicate is a plain-language verb-noun**, never the schema enum. `MUST_BE_INFORMED_OF` becomes "implementer of this plan." The vocabulary map lives at the surface; the primitive is dumb.
- **Quiet styling.** Sunk background (`bg-bg-surface-sunk`), small icon, label-size text. The justification is informational, not load-bearing visually.
- **Optional basis** is the second sentence. "Active since Aug 14, 2024." If basis is missing, the section is still meaningful with just the predicate.

### Where it lands
- Right rail on `/students/[id]`.

---

## PrCreationShell

GitHub-PR-creation pattern. Two-column: wide form on the left, sticky right rail (checks + reviewer + flags), sticky bottom status box that names the next action. The one place GitHub wins outright in our paradigm.

### Props

```ts
interface PrCreationShellProps {
  title: string;
  subtitle?: string;
  children: React.ReactNode;     // the form fields
  sidebar: React.ReactNode;      // checks + reviewer + flags
  statusBox?: React.ReactNode;   // sticky bottom — names the next action
}
```

### Sub-components

- `ChecksPanel({ total, passing, items })` — "N / M · passing" header with per-item green-or-red dot list.
- `ReviewerCard({ name, roleLabel, status })` — required-reviewer card with status line ("Awaiting submission" / "Approved" / "Changes requested").

### Rules

- **Sticky bottom status box** is the GitHub-equivalent "what happens next" — never a hidden FAQ.
- **One primary action per surface**, visually distinct (filled dark button) from secondary verbs (outlined / muted).
- **Live validation in the checks panel**, not on submit. The user knows what's missing while typing, not after they click.

### Where it lands
- `/pwn/new` — case manager drafts a PWN.
- `/pwn/[id]` — administrator reviews and signs (uses the shell but reads the artifact rather than editing).

---

## PrReviewersList

GitHub-PR-reviewers panel pattern. One dense row per reviewer with status pill + optional inline action. Sorted by actionability (failed → changes_requested → pending → sent → acknowledged → approved).

### Props

```ts
type ReviewerStatus =
  | "approved"
  | "changes_requested"
  | "pending"
  | "sent"
  | "acknowledged"
  | "failed";

interface ReviewerRow {
  name: string;
  roleLabel?: string;
  status: ReviewerStatus;
  detail?: string;
  action?: { label: string; href: string };     // text-link variant
  actionNode?: React.ReactNode;                 // custom button (client component)
  href?: string;                                // optional whole-row link
}

interface PrReviewersListProps {
  rows: ReviewerRow[];
  heading?: string;
  batchAction?: { label: string; href: string };
  emptyLabel?: string;
}
```

### Rules

- **Severity is rare** — same rule as TrackBoardRow. Most rows in steady state should be `acknowledged` or `approved` (calm). Failures rise to attention via the sort, not via color washes.
- **Batch action only when ≥ 2 rows share a pending state.** Otherwise the per-row action is enough.
- **`actionNode` takes precedence over `action`** — used when the inline action needs to be a client component (e.g. POST + refresh).
- **Client component** (`"use client"`) because action buttons need `onClick`.

### Where it lands
- `/ieps/[id]/notify` — implementer acknowledgement queue.
- `/admin` — administrator signature queue (each row is a drafted PWN; the "reviewer" is the drafter).

---

## DisclosureCard

Three-layer progressive disclosure. Layer 1 (headline + summary) always visible; Layer 2 (context) hidden behind a `<details>` disclosure; Layer 3 (verbatim citation) reachable via a small `§` button. Audience tone swaps via the `audience` prop.

### Props

```ts
type DisclosureAudience = "family" | "staff" | "admin";

interface DisclosureCardProps {
  headline: string;
  summary?: React.ReactNode;
  context?: React.ReactNode;
  citation?: { ref: string; text: string };
  audience?: DisclosureAudience;     // default "staff"
  defaultOpen?: boolean;
}
```

### The three layers

1. **Layer 1 — Headline + summary.** Plain language, always visible. The reader never has to expand to understand what the thing is.
2. **Layer 2 — Context.** Click to expand. "What does this mean / why does this matter."
3. **Layer 3 — Citation.** A `§` button opens the verbatim regulation text inline. Never the lead.

### Audience tone

Same component, three voices. The `audience` prop changes spacing and heading size; the copy lives at the call site:

| Audience | Heading | Spacing | Tone |
|---|---|---|---|
| `family` | title-sized, font-heading | generous (p-5) | reassuring, second-person |
| `staff` | body, font-medium | tight (p-4) | clinical, scan-friendly |
| `admin` | same as staff | tight | audit voice; citations surfaced |

### Rules

- **Built on semantic `<details>`** — works without JavaScript, native a11y. No need for `useState` to track open state for the basic disclosure.
- **Layer 3 stays subordinate.** The `§` button is small and quiet; never make it the primary affordance, even on admin surfaces.

### Where it lands
- `/family`, `/family/consent/[id]`, `/family/notices/[id]` — every family-portal card.
- `/ieps/[id]/progress-report` — per-goal sections.
- `/pwn/[id]` — administrator review; each of the 7 §300.503(b) fields renders as a DisclosureCard.

---

## PersonaSwitcher

Cookie-driven persona swap. Grouped by persona kind. Lives in `SidebarFooter` on staff routes and in the footer of the family layout.

### Props

```ts
interface PersonaSwitcherProps {
  current: { personId: string; displayName: string; kind: PersonaKind };
  options: Array<{ personId: string; displayName: string; kind: PersonaKind }>;
}
```

### Rules

- **Client component.** Uses `useRouter().refresh()` after POST to `/api/persona`.
- **Base UI Menu, not Radix.** Menu items use `onClick`, not `onSelect`. Group labels must live inside `<DropdownMenuGroup>`, not plain `<div>`s. See `PersonaSwitcher.tsx` for the canonical pattern.
- **Always shows the current name + kind**, never just the kind. The displayed identity is the actor's name (e.g. "Dr. Tanya Washington"), and the kind ("Administrator") is the second line.

### Where it lands
- `(staff)/layout.tsx` — bottom of the sidebar.
- `(family)/layout.tsx` — footer band.

---

## Scaffolding (route-level structure)

These aren't primitives; they're the route-group layouts that wrap pages. They exist so every route gets the same skeleton.

| File | Purpose |
|---|---|
| `src/app/layout.tsx` | Root layout — `<html>`, `<body>`, fonts, `Providers`. No shell chrome. |
| `src/app/(staff)/layout.tsx` | Staff shell — `Sidebar` (nav + `PersonaSwitcher`) + `SidebarInset` main pane. Persona-aware nav. Family persona redirects to `/family`. |
| `src/app/(staff)/students/[id]/layout.tsx` | Mounts `StudentHeaderBar` with overview/IEP/PWN tabs. Rights-gates via `deriveVisibility`. |
| `src/app/(staff)/ieps/[id]/layout.tsx` | Mounts `StudentHeaderBar` resolved from the IEP version's student. Tabs: Overview / Current IEP / Notify / Progress. |
| `src/app/(family)/layout.tsx` | Mobile-first container (≤ 44 rem). Header band with org identity + actor name; footer band with `PersonaSwitcher`. Non-family personas redirect to `/`. |

When a new route is added, it inherits the closest layout — pages should not re-implement the header or persona switcher.

---

## Single rules — enforced across primitives

### Status — one rule per primitive type

| Surface type | Primary status signal |
|---|---|
| Row (`ActionRow`, `TrackBoardRow`, `PrReviewersList` row, `OutstandingOrdersPanel` row, `ProblemList` row) | Dot in solid hue (left edge) + optional left rail where the primitive contract defines one |
| Card (`CareGapCard`) | 3 px left rail in solid hue + verb-link tint matching the status |
| Pill (`StudentHeaderBar` alert, in-row status pill) | Surface tint + foreground in matching dark hue + border |
| Inline meta | Small dot (1.5 / 2 px) + neutral text |

**A primitive never uses both rail AND surface tint as its primary signal.** Rail OR surface; pick one per primitive.

### Deadlines — absolute over delta past 7 days

- **Within 7 days:** "Due in 3 school days" / "3 days past due" — delta is the headline.
- **Past 7 days:** "Was due Apr 26" / "Renewal due Jan 11" — absolute date wins.
- **Past 30 days:** the delta is decorative; the absolute *month-year* is the headline ("Was due Sep 2025"). Day-precision is noise.

`countSchoolDaysBetween()` from [`src/lib/deadlines/calendar.ts`](../../prototypes/iep-case-management/src/lib/deadlines/calendar.ts) is the engine — every surface calls it via [`defaultCalendarRegistry()`](../../prototypes/iep-case-management/src/lib/deadlines/default-registry.ts). Never approximate school days as `calendarDays × 5/7`.

### Click contracts

- **Whole-row links** (`ActionRow`, `TrackBoardRow`, `EntityLookupRow`, `OutstandingOrdersPanel` row) — the entire row is a `<Link>`. The visible "verb" is read for affordance; the destination is the contract.
- **Inline actions inside whole-row links** (`PrReviewersList` action) — the inline action wraps its `onClick` in `stopPropagation` so the row link doesn't fire on action-click. The action is a client-component button when it POSTs; a `<Link>` when it navigates.
- **Status pills are never clickable** except `GoalStatusOverride` on `/ieps/[id]/progress-report`, which is a deliberate override affordance.

### Audience tone (family vs staff vs admin)

Same data, three voices. The voice swap happens at the *call site*, not in the primitive. The primitive accepts an `audience` prop on `DisclosureCard`; everywhere else, the surface decides the copy. Examples:

| Surface | Voice | Sample headline |
|---|---|---|
| `/` (case manager) | Staff | "2 reviews need your attention today." |
| `/family` (parent) | Family | "We have a few things that need your attention." |
| `/compliance` (admin) | Audit | "OBL-004 · 34 CFR §300.324(b)(1) — annual review · 3 students overdue" |

The compliance / audit voice is the only place obligation IDs and CFR citations surface in user copy. Everywhere else, the system *knows* the obligation but doesn't show it.

---

## What is NOT a primitive

These live in `src/components/ui/` (Radix-shell shadcn primitives — the floor of the design system) and `src/components/viz/` (graph visualization — kept untouched in the regen). They're consumed by primitives but never compose at the page level:

- `Button`, `Input`, `Textarea`, `Tabs`, `Dialog`, `Sheet`, `Drawer`, `DropdownMenu`, `Tooltip`, `Sidebar`, `Card`, `Badge`, `Skeleton`, `Table`, `Separator`, `ScrollArea`, `Select` (`src/components/ui/`)
- `GraphCanvas`, `RegisterSubject`, `RightsGraphView`, `StateChartView`, `VizBadge`, `VizModal`, `VizProvider`, `VizTrigger` (`src/components/viz/`)
- `DevClockProvider`, `TimeMachine` (`src/components/clock/` — dev tooling)

Per-surface state components live next to the page that owns them, not under `primitives/`. Examples:
- [`GoalStatusOverride`](../../prototypes/iep-case-management/src/app/(staff)/ieps/[id]/progress-report/GoalStatusOverride.tsx) — only used on the progress report
- [`PwnDrafter`](../../prototypes/iep-case-management/src/app/(staff)/pwn/new/PwnDrafter.tsx), [`PwnReviewActions`](../../prototypes/iep-case-management/src/app/(staff)/pwn/[id]/PwnReviewActions.tsx) — PWN flow only
- [`SendNoticeButton`](../../prototypes/iep-case-management/src/app/(staff)/ieps/[id]/notify/SendNoticeButton.tsx) — notify flow only
- [`ConsentResponseForm`](../../prototypes/iep-case-management/src/app/(family)/family/consent/[id]/ConsentResponseForm.tsx), [`AcknowledgeForm`](../../prototypes/iep-case-management/src/app/(family)/family/notices/[id]/AcknowledgeForm.tsx) — family routes only

These are normal components, not primitives. If one starts getting imported from multiple unrelated surfaces, *that's* the signal to lift it into `primitives/` and write a section here.

---

## When to update this doc

- A new primitive is added to `src/components/primitives/`.
- A primitive's props change in a non-backwards-compatible way.
- A new single-rule emerges (e.g. "every row uses the same focus-ring shape") that applies across primitives.
- The naming of a primitive changes (rare; the paradigm.md mapping should change first).

If you're tempted to add another primitive, the question to answer here first is *which named pattern in paradigm.md does this map to?* If the answer is "a new one," the paradigm change comes before the primitive change.
