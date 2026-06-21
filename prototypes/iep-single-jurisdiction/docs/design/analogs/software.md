# Software analogs

Eight products. Together they cover the GitHub change-management layer of our hybrid paradigm plus the broader interaction patterns we lean on for queues, dashboards, wizards, and persistent navigation.

## How to read each entry

- **Elevator** — what the product *is* in one line.
- **Workflows it solves** — the user journeys that map most cleanly to our case-management work.
- **Patterns to steal** — named UI moves we lift, with one-line composition rules.
- **What doesn't transfer** — moves that look right at first but break in our domain.
- **Where it lands** — the routes / primitives in this app that adopt it.

---

## GitHub — Notifications inbox

**Elevator.** A bucketed, dismissible queue of "things you need to look at," with an explicit *zero state* you can actually reach.

### Workflows it solves

- Triaging a backlog of asynchronous requests (review requested, mentioned, assigned, subscribed) without losing track of which were already handled.
- Reaching "all caught up" as a terminal goal that the UI celebrates rather than hiding.
- Re-surfacing items that need attention later (snooze) without forcing you to remember.

### Patterns to steal

- **Bucketed inbox by reason.** Filters are nouns the user already thinks in: *Review requested · Mentioned · Assigned · Subscribed*. Not "Priority 1 / Priority 2" — which forces the user to invent their own mental model.
- **Terminal "all caught up" state.** The empty state has a name, a small illustration, and reads as a *win*. Indicator counts always include zero and that zero is a thing you can hit.
- **Snooze, batch archive, "mark done."** Three verbs at the row level + a row-multi-select for the same three at the queue level.
- **One row per "thing"**, not one row per signal. If two events happen on the same PR, the inbox row updates in place rather than duplicating.

### What doesn't transfer

- GitHub's queue is **for me**. A district administrator's queue is for *the district*. Don't auto-archive on view — compliance audits require artifacts that the admin "saw and chose not to act."
- "Mark done" in GitHub is a personal annotation. In our world a notice is acknowledged or not — and that's a *legal fact*, not a personal annotation. Wire row-level verbs to real domain events, never to local-only UI state.

### Where it lands

- `/` (home) when persona is **case manager / administrator** — the action queue.
- The terminal "all caught up" copy on `/` and `/family` when there are no care gaps.

---

## GitHub — Pull request view

**Elevator.** Take a proposed change, gate it on required reviewers + automated checks, and let the conversation about the change live alongside the change itself.

### Workflows it solves

- Authoring a proposal that's small enough to review at one sitting.
- Reviewing as a structured exchange (request changes, approve, comment) rather than free-form email.
- Making the *current state of approval* glanceable — anyone can land on the PR and read off "what's blocking this from shipping."
- Auditing what happened: who reviewed, what they said, what changed in response.

### Patterns to steal

- **Required-reviewer card on the right rail.** Each reviewer's status pill (Approved / Changes requested / Pending) + an inline "Re-request review" verb. Sorted by actionable-ness, not alphabetically.
- **Checks panel under the diff** — "All checks passing · N/M" with each check named. Failures call out the specific failing assertion, not just a red dot.
- **Status box at the bottom that names the next action.** "Awaiting administrator signature." "Address admin's note and re-submit." Replaces an FAQ about "what happens next."
- **Threaded review comments anchored to the artifact.** Discussion is *about specific words*, not standalone.
- **State transitions are visible verbs.** "Ready for review," "Convert to draft," "Merge" — never a dropdown of obscure status names.

### What doesn't transfer

- A PWN is a *structured artifact*, not free-form text — there's nothing to diff line-by-line in the GitHub sense. The "diff" equivalent is "did the case manager fill all 7 §300.503(b) fields, and how does this PWN differ from the proposed plan vs. the current plan?" Render that as a structured check panel, not as inline text comparison.
- "Merge" in GitHub is a write. In our world the equivalent is *sign and send* — and the writer (case manager) and the signer (administrator) are different people. Default merge UX assumes the author can self-merge; we never do that.

### Where it lands

- [`/pwn/new`](../../prototypes/iep-case-management/src/app/(staff)/pwn/new) — the GitHub-PR-creation surface (the one place GitHub wins outright in our paradigm).
- [`/pwn/[id]`](../../prototypes/iep-case-management/src/app/(staff)/pwn/[id]) — administrator review-and-sign surface.
- Primitive: [`PrCreationShell`](../../prototypes/iep-case-management/src/components/primitives/PrCreationShell.tsx) + `ChecksPanel` + `ReviewerCard`.

---

## GitHub — Insights / Pulse

**Elevator.** Time-series rollup of activity (commits, PRs merged, top contributors) for a repository, in calm read-only charts.

### Workflows it solves

- "Is this project healthy?" without forcing the viewer to interpret raw timelines.
- "Who's doing the work?" via contributor breakdowns with explicit time windows.
- "What changed recently?" via Pulse — a weekly digest with structured sections.

### Patterns to steal

- **Pulse-style weekly digest.** Sections: opened / closed / merged / new contributors. Each is countable and clickable into the underlying list.
- **Contributors view as a roster, not a leaderboard.** Avatars + activity bars + commit counts; competition framing absent.
- **Date-range scoping that defaults to "the last natural unit" (week / month) rather than arbitrary windows.**

### What doesn't transfer

- Insights is for *people who run repos*. The equivalent audience here is district administrators — and their version is a *compliance* dashboard, not a *velocity* dashboard. Number of PWNs delivered is not a goal to maximize.

### Where it lands

- [`/compliance`](../../prototypes/iep-case-management/src/app/(staff)/compliance) — surveyor dashboard voice (audience: administrators auditing the district).
- [`/admin`](../../prototypes/iep-case-management/src/app/(staff)/admin) — district snapshot with `CareGapCard` rollups.

---

## Linear — issue detail

**Elevator.** A keyboard-driven issue tracker with calm typography, properties on a persistent right rail, and a deliberate refusal to drown the user in metadata.

### Workflows it solves

- Working an issue without ever leaving the page (status, assignee, priority, labels all live in the rail; you change them in place with cmd-K or J/K).
- Reading the issue *body* with comfortable line length, separated from the metadata so the metadata never crowds the prose.
- Triage: navigating a list, opening an issue, deciding, closing — entirely from the keyboard.

### Patterns to steal

- **Persistent right rail of properties.** Status / assignee / priority / labels / project. Always visible. Never modal. The body breathes because the metadata is somewhere else.
- **Priority as an icon, not a color.** Red is reserved for *severity*; priority is a quiet shape (the four-dot ladder).
- **Calm typography.** Body text is real reading-size; headings are weight, not size. Default to "nothing shouts."
- **Cmd-K everywhere.** Every state change is a verb in a command palette, in addition to a button.

### What doesn't transfer

- Linear's audience is engineers who *want* dense keyboard navigation. Half our personas (parents, gen-ed teachers) won't touch a keyboard shortcut. Don't gate any verb behind cmd-K-only.
- Linear's "no metadata clutter" works because their domain is small (~15 properties per issue). Our IEP version has dozens of structured fields by spec; we can't hide them, only chunk them by domain.

### Where it lands

- The right-rail pattern on [`/students/[id]`](../../prototypes/iep-case-management/src/app/(staff)/students/[id]/page.tsx) (Active concerns + Justification trail).
- The right-rail properties strip pattern on [`/ieps/[id]`](../../prototypes/iep-case-management/src/app/(staff)/ieps/[id]) (version chain, watchers, outstanding notices).

---

## Stripe — Dashboard / Disputes

**Elevator.** A high-stakes operations dashboard for time-sensitive financial work, with absolute deadlines as headline elements and one-click batch evidence upload.

### Workflows it solves

- "I need to respond to a dispute by Fri Mar 8 or I lose the case" — the deadline is the headline, not a chip.
- "Upload everything Stripe asked for" — multi-file batch upload as a single primary action, with clear "what's missing" feedback.
- Triaging a queue of disputes by deadline first, then by amount.

### Patterns to steal

- **Absolute deadlines, not deltas, past 7 days.** "Respond by Fri Mar 8" — never "3 days remaining" without the absolute. The absolute survives across refreshes; the delta lies the instant you stop looking.
- **Compact status chips with semantic color.** Five (and only five) status colors. Status pill always carries an icon + text.
- **Primary action prominence.** Exactly one primary button per surface, visually distinct from secondary verbs. "Respond" is a verb the user reads; "Edit details" is a quieter affordance.
- **One-click batch evidence upload** with progress per file. The evidence is structured data with named slots, not a free-form attachment list.

### What doesn't transfer

- Stripe's stakes are *money*, which has a unit and a number. Our stakes are *a child's plan*, which is harder to summarize numerically. Don't reach for "total IEP value" or similar leaderboard metrics — they sound objective and they're meaningless.
- Stripe defaults to USD-formatted columns. Our equivalent is school-day countdowns; mix calendar + school-day units carefully (and always say which is which).

### Where it lands

- Deadline rendering rule everywhere — see [`primitives.md`](../primitives.md) for the "absolute date over delta" rule.
- The signature-queue rows on [`/admin`](../../prototypes/iep-case-management/src/app/(staff)/admin).
- The 45-school-day countdown chips on [`/evaluations`](../../prototypes/iep-case-management/src/app/(staff)/evaluations).

---

## Slack — left rail

**Elevator.** A persistent left navigation rail with workspace switching, channel hierarchy, and unread badges that scale to thousands of channels.

### Workflows it solves

- Switching between workspaces (tenants / districts in our world) without losing context within each.
- Knowing where you are at a glance — the active channel is always highlighted in the rail.
- Spatial memory: the same channel is in the same place every time.

### Patterns to steal

- **Persistent left rail with workspace switcher at top.** In our case: a district/tenant switcher (when we add multi-tenant in production) + the persona switcher at the bottom.
- **Iconified nav** that can collapse to icons-only on narrow viewports, with tooltips on hover.
- **Active-state highlighting on the current section**, not just route highlight on direct match — the section's anchor stays lit when you're deep in a sub-page.

### What doesn't transfer

- Slack's unread badges are for messages. Our equivalent is *care gaps*, and we *don't* badge — care-gap framing wants the gap to live at the headline of the home page, not as a tiny number on a nav item the user might miss.
- Slack assumes one user, many workspaces. We assume one persona, one tenant — so workspace switching is rare. The persona switcher is the equivalent and lives at the *bottom*, not the top.

### Where it lands

- [`src/app/(staff)/layout.tsx`](../../prototypes/iep-case-management/src/app/(staff)/layout.tsx) — Sidebar component composes Slack's pattern.
- Primitive: [`PersonaSwitcher`](../../prototypes/iep-case-management/src/components/primitives/PersonaSwitcher.tsx).

---

## PagerDuty / Datadog — incident surface

**Elevator.** On-call response tooling where severity is always visible, SLA breaches drive routing, and an audit trail of "who did what when" is first-class.

### Workflows it solves

- Triaging incidents by severity in real time, with on-call rotation determining who pages.
- Watching an SLA clock and knowing exactly when it's about to breach.
- Post-incident review: every action timestamped, every actor named.

### Patterns to steal

- **Severity tags always present.** Not behind a hover; not collapsed; always in the row. Combined with text (icon + word: "P1 · critical") so color isn't load-bearing.
- **SLA-breach surfacing.** When something *is* breaching, the row shifts visually — but the surfacing is rare. PagerDuty's red is meaningful because most rows aren't red.
- **Timeline view per entity.** Linear, time-ordered, every action a row. Used post-incident; in our world this is the audit trail per student.

### What doesn't transfer

- PagerDuty is built for *seconds-matter* response. Our timelines are days-to-months. Don't reach for real-time refresh / push notifications until we know which workflows actually require it (probably: PWN delivery + ARD scheduling).
- "Acknowledge" in PagerDuty is "I've seen this." Acknowledge in IDEA-land is a legal fact. Don't conflate them — `notice.acknowledge` ≠ "I saw the notice exists."

### Where it lands

- Severity tagging on track-board rows ([`TrackBoardRow`](../../prototypes/iep-case-management/src/components/primitives/TrackBoardRow.tsx)) — acuity column + status pill.
- SLA-breach treatment on overdue annual reviews on `/`.
- Audit trail surface — future work, not yet built.

---

## Salesforce / HubSpot — rep queue

**Elevator.** Per-account rollup so a rep with 200 prospects sees one row per account (not one row per email), with the most recent activity surfacing in place.

### Workflows it solves

- "Which of my accounts needs attention today?" without scrolling through every individual signal.
- Spotting accounts where multiple things have changed since last review.
- Maintaining a working memory of "I last touched this account on…" without keeping a separate journal.

### Patterns to steal

- **Per-entity rollup.** N rows of the same template collapse into one card. The card surfaces the *worst* signal across the account and a one-click drill-in.
- **Time-since indicator.** "5 days since last contact" with explicit thresholds for color.
- **Activity feed in the drill-in.** Once you open the account, the timeline of events is right there — no clicking through to a separate Activities tab.

### What doesn't transfer

- Salesforce is built for *selling* accounts. The implicit goal is to close. Our equivalent goal is *not* to close — it's stewardship. Don't import metaphors like "deal stage," "pipeline value," "conversion rate."
- HubSpot's queue assumes one rep owns the account. In our world a student has a team — case manager + implementers + family + evaluator. The "owner" framing breaks down; render the team instead.

### Where it lands

- [`TrackBoardRow`](../../prototypes/iep-case-management/src/components/primitives/TrackBoardRow.tsx) — one row per student, worst-signal-wins.
- The `daysSinceLastCapture` cadence indicator on [`VitalsTrendStrip`](../../prototypes/iep-case-management/src/components/primitives/VitalsTrendStrip.tsx).

---

## TurboTax / Plaid Link — progressive form

**Elevator.** Multi-step intake of structured information where the user can save, resume, and trust that the system will validate each step before they advance.

### Workflows it solves

- Completing a long, error-prone form across multiple sessions (TurboTax can take 6+ sittings).
- Knowing where you are in the flow and roughly how much is left.
- Recovering from a wrong answer at step 3 without restarting at step 1.

### Patterns to steal

- **Progress bar with estimated time remaining.** Honest estimates beat optimistic ones — "about 15 minutes" with the user finishing in 18 is fine; "2 minutes" with the user finishing in 15 destroys trust.
- **Save and resume across sessions.** Drafts persist by default, even on hard exit. Surface a "you have a draft" affordance at the entry point.
- **Per-step validation that names the missing piece**, not just "complete required fields." "Add at least one evaluation report" beats "Field is required."
- **Branching that explains itself.** When step 4 depends on the answer at step 2, TurboTax says "because you said X, we need to ask Y." We need the same — "Spanish translation required because parent's primary language is Spanish."

### What doesn't transfer

- TurboTax is designed for *yearly* use by *non-experts*. Case managers do PWNs weekly and are experts. Single-page-with-validation often beats multistep wizard for them. Wizard is for legally-consequential first-time flows (initial evaluation consent, manifestation determination), not for the bulk of PWN drafting.

### Where it lands

- The 7-field PWN drafter on [`/pwn/new`](../../prototypes/iep-case-management/src/app/(staff)/pwn/new) — currently single-page with live checks panel; manifestation determination + initial-evaluation consent are candidates for the multistep variant.

---

## Apple Reminders / Things 3 — terminal lists

**Elevator.** Personal task management where "done" is a clean check, "overdue" is a red date (not a chip), and you can actually reach an empty list.

### Workflows it solves

- Daily / weekly review where the user sees only what's *due*, not everything that *exists*.
- Hitting zero — Things 3 actively rewards the empty list visually.
- Triage by "today / tomorrow / this week / later" — natural time buckets, not arbitrary priorities.

### Patterns to steal

- **Today / tomorrow / this week / later buckets**, not custom date ranges. Users think in those four units.
- **Overdue is red text in the date field**, not a chip elsewhere. The date itself shouts; there's no extra UI.
- **Empty state is a destination.** "You're all caught up" is a recognized visual reward.
- **Past 30 days, roll dates to month-year.** "Sep 2025" beats "209 days late" — past a certain point, the precise day-count is noise.

### What doesn't transfer

- Things 3 is for *personal* tasks. The user owns the list and can ignore it without consequence. Our case manager's queue is *legal*; "snooze" doesn't make an obligation go away. We can adopt the visual treatment but never the affordance to dismiss.

### Where it lands

- The "all caught up" terminal state on `/` and `/family`.
- The "absolute date past 7 days" rule in [primitives.md](../primitives.md).
- Date formatting in [`CareGapCard`](../../prototypes/iep-case-management/src/components/primitives/CareGapCard.tsx).
