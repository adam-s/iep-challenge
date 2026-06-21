# Healthcare throughput analogs

Four products. Together they cover the *throughput* shape of healthcare software: high volume, time-paced, panel-management, "what's next." Pair with [healthcare-stewardship.md](healthcare-stewardship.md) — that's the slower, longitudinal layer (treatment plans, periodic assessments). This file is the daily-operations layer.

## How to read each entry

- **Elevator** — what the product *is* in one line.
- **Workflows it solves** — the user journeys that map most cleanly to our case-management work.
- **Patterns to steal** — named UI moves we lift, with one-line composition rules.
- **What doesn't transfer** — moves that look right at first but break in our domain.
- **Where it lands** — the routes / primitives in this app that adopt it.

---

## ED track board (Epic ED / Cerner FirstNet / Wellsoft)

**Elevator.** A single dense at-a-glance table that the entire emergency department uses to know who's where, how sick they are, and what's needed next. The primary working surface of the unit, refreshing every few seconds during a shift.

### Workflows it solves
- The charge nurse glances at one screen and knows the state of the whole unit: who's waiting, who's been seen, who's about to leave, who's deteriorating.
- A provider opens the board, sees their patients in red / yellow / green acuity, picks the highest-acuity one, clicks in. No "build a query" intermediate.
- "Length of stay" (LOS) is hero data — a patient who's been in a bed for 6 hours is a different problem than one who's been there for 30 minutes, and the board makes that legible without arithmetic.

### Patterns to steal
- **Track-board row composition.** Identifier · name · acuity column (color-coded) · LOS timer (escalating color) · assigned-to · disposition / status · action affordance. All on one dense row. *Every column earns its place.*
- **Acuity-coded left column.** A single solid hue on the left edge that the eye locks onto at a glance. Red / yellow / green; never anything else.
- **LOS that escalates visually.** Not just "elapsed," but with thresholds: at 4 hrs the color shifts, at 6 hrs it shifts again. The escalation is the product feature, not a CSS afterthought.
- **One row per patient, never per signal.** If a patient has three open orders, the row surfaces the worst-acuity one; the others appear when you drill in.
- **Real-time refresh, but in-place.** New patients appear without scroll-jump; status changes update the existing row rather than re-sorting the whole table.

### What doesn't transfer
- **Real-time auto-refresh is for seconds-matter response.** Our timelines are days-to-months. We pay the complexity cost (push, websockets, optimistic UI reconciliation) only when a workflow genuinely needs sub-minute updates — probably never for case management.
- **Acuity in the ED maps to "severity of medical condition."** In our world, acuity is "urgency of obligation" — overdue annual reviews, missing notices, unsigned PWNs. Don't conflate them — a student is not "critically ill"; their *plan* is overdue.

### Where it lands
- [`/` (home)](../../prototypes/iep-case-management/src/app/(staff)/page.tsx) — the case manager / sped teacher / evaluator caseload.
- Primitive: [`TrackBoardRow`](../../prototypes/iep-case-management/src/components/primitives/TrackBoardRow.tsx).

---

## Outpatient panel management (Athena, OneMedical, Practice Fusion)

**Elevator.** A primary-care provider has a *panel* of ~1,500 patients. They never see most of them today, but the software has to surface the ones with care gaps — the ones overdue for a screening, lab, or follow-up — and route the provider's attention.

### Workflows it solves
- Daily prep before clinic: "of the 20 patients on my schedule today, who has open care gaps I should address while they're here?"
- Population health: "across my entire panel, who's overdue for a diabetic foot exam? Who needs a mammogram?" Trigger outreach in batch.
- Closing the loop on labs / referrals / messages without the provider having to remember.

### Patterns to steal
- **Care-gap dashboard.** "X patients have an overdue mammogram (last screened > 2 yrs ago) [outreach]" — a gap framed in absolute time with a verb. Not a count chip. Not a leaderboard. A gap + a verb.
- **Bucketed inbox.** Labs / messages / refills / authorizations — each is a noun the provider already thinks in. Counts beside each bucket; opening a bucket is one click.
- **Schedule-driven prep view.** Today's appointments listed in time order; each row pre-loads "what to address with this patient today" (open gaps, recent results).
- **Outreach tracking.** "Sent outreach Apr 3 — no response" is structured data that surfaces in the row, not a buried sub-tab.

### What doesn't transfer
- **Panel sizes in outpatient are ~1,500 per provider.** Our case managers carry 25–35 students each. Don't optimize for scale we don't have — the dense table layout is right; the "filter by zip code" affordances are overkill.
- **Care gaps are typically standardized clinical measures** (USPSTF guidelines). Our equivalent is federal+state obligation IDs — and unlike clinical measures, the obligation list is hierarchical (OBL-004 annual review supersedes OBL-024 mid-year revision). Don't render a flat list of all gaps; respect the precedence.

### Where it lands
- [`CareGapCard`](../../prototypes/iep-case-management/src/components/primitives/CareGapCard.tsx) — care-gap framing on `/` and `/admin`.
- The headline-then-track-board layout on `/`.
- The obligation-row sections on `/compliance` (audit voice of the same data).

---

## Inpatient EHR patient chart (Cerner, Epic)

**Elevator.** When a patient is admitted, every clinician who interacts with them does so through a *single patient chart* with a persistent header strip naming who they are, what they're admitted for, and what's most critical right now. The header doesn't change; the body does.

### Workflows it solves
- Multiple clinicians (admitting MD, nursing, consults, pharmacy) working the same chart across days without ever losing track of *which patient*.
- A clinician navigates between Vitals → Labs → Orders → Notes → Imaging — same chart, different views — and the patient strip stays loaded.
- Quick orientation when a new clinician picks up the chart at handoff: read the header bar, know the patient.

### Patterns to steal
- **Persistent patient header bar.** Name · MRN · age · sex · room · allergies · code status · primary admitting dx. Always visible across every sub-view. The user is *never lost*.
- **Role-based view variants.** Same chart, but a nurse's "vitals + meds" tab is different from a physician's "problems + orders" tab. The chart knows the role; the tabs auto-prioritize.
- **Alert chips in the header.** "Critical lab — K+ 2.4" sits in the header until acknowledged. Not buried in a sidebar; lives where every clinician sees it.
- **Tab navigation with active-state highlighting.** Twenty+ tabs across a patient chart; only one is active. Spatial memory keeps the others always-in-the-same-place.

### What doesn't transfer
- **EHR header bars are dense to the point of unreadable** — 20+ fields packed into a thin strip. Our version restraints to ~5 fields: name + grade + school + language + plan status + at most 2 alerts. The principle is *persistent identity*, not *cram every fact*.
- **Inpatient EHR is built for clinicians.** Family doesn't see the staff patient chart. We have a *parallel* family view (`/family`) — the patient header pattern doesn't transfer there; the family portal speaks differently.
- **"Code status" / "allergies" don't have IEP analogs.** Resist the urge to invent symmetric fields; the IEP equivalent is "primary language for notice routing" and "plan status" (active / draft).

### Where it lands
- Primitive: [`StudentHeaderBar`](../../prototypes/iep-case-management/src/components/primitives/StudentHeaderBar.tsx).
- Mounted in layouts at `/students/[id]` and `/ieps/[id]`.

---

## OneMedical patient portal

**Elevator.** The patient-facing companion to a clinic. Calm, plain-language, mobile-first, designed so a non-clinician can navigate care decisions without feeling stupid.

### Workflows it solves
- Booking a visit, viewing a result, messaging a clinician — without translating clinical jargon.
- Reading what a clinician said in a note (released to the portal) and understanding the takeaway.
- Acknowledging that you read something — the portal records it for the medical record.

### Patterns to steal
- **Mobile-first layout.** Single column, generous padding, single decision per screen. The user is often on a phone between activities.
- **Plain-language clinical communication.** "Your potassium is a little low. We're going to want to retest in 2 weeks." Not "K+ 3.1, recommend repeat 2/52."
- **Decision aids as the centerpiece of consent.** When the patient must agree to something, the portal renders side-by-side "if you agree" / "if you decline" outcome paragraphs, in plain English.
- **Trust signals.** Calm visual confirmation that things are intact — "Your records are up to date," not "no errors detected."
- **Acknowledgement as a recordable event.** Patient clicks "I've read this," portal POSTs the timestamp, medical record updates. No celebration — just a quiet recorded fact.

### What doesn't transfer
- **OneMedical assumes the patient is the only legal party.** In our world a student may have two parents, a foster parent, a surrogate, or the aged-in student themselves — and the "legal party" set can change mid-year. The portal needs to render *the legal-party graph*, not "your account."
- **The portal can be opaque about what's still pending** — "we'll let you know when the result is in." Our parents don't have that luxury; an unacknowledged notice has a legal countdown. Be explicit about pending obligations on the family side.

### Where it lands
- `(family)` route group entirely — [`/family`](../../prototypes/iep-case-management/src/app/(family)/family/page.tsx), [`/family/consent/[id]`](../../prototypes/iep-case-management/src/app/(family)/family/consent/[id]/page.tsx), [`/family/notices/[id]`](../../prototypes/iep-case-management/src/app/(family)/family/notices/[id]/page.tsx).
- Primitive: [`DisclosureCard`](../../prototypes/iep-case-management/src/components/primitives/DisclosureCard.tsx) with `audience="family"`.
- The trust signal at the top of `/family`.
