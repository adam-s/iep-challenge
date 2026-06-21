# IEP user-journey iteration — walking the app

**Status:** running journal of journey walks + fixes (the "No code changes yet" header is stale — many fixes below shipped). Read as a dated log, not a current plan.
**Date:** 2026-05-26 → ongoing · **Reality-checked:** 2026-05-28
**Pairs with:** [competitor-gap-analysis.md](./competitor-gap-analysis.md) (what we must beat), [ospi-feasibility-summary.md](./ospi-feasibility-summary.md) (one state's pain catalog), [iep-document-design.md](./iep-document-design.md) (the substrate this iteration drives toward), [legal-dms-foundation.md](./legal-dms-foundation.md) (why the substrate matters), [foundation-hardening.md](./foundation-hardening.md) (current direction).

> **Reality-check (2026-05-28).** This is a journal; most fixes it records (the authority-model fix so case managers can add people, the transfer-in ARD states, the PWN `objected` state) **did ship and are verified in code.** Two items are described as shipped but **do not exist in the codebase** — corrected inline below: (a) the **parent-amendment surface** (`iep.requestAmendment` server action + route + affordance) — not found; and (b) a claimed **ARD-lifecycle test file** — no such test exists. Scenario-2 verdicts marked "captured after the next dev-server restart" are **pending**, not confirmed. Verdict claims in this doc are the author's persona-walk notes, not independently verified gate results.

---

## 1. What we're doing — the iteration loop

We are going to **use the interface, end-to-end, like a real district person.** The story arc is: a student needs help with an IEP. To get them help, we have to onboard the parent, register the student, link them, then begin the IEP process. We walk this slowly, one step at a time, impostering each persona at each step. Anything that sucks — schema, xstate guard, rights policy, role wording, button copy, form field, missing affordance, dead-end, leaked implementation detail — gets fixed on contact, in the same iteration where it surfaced.

**The verdict-gate from [`plugin2/CLAUDE.md`](../CLAUDE.md) is the stop condition.** Five personas (Casey / Pat / Priya / Sam / Avery) answer 1/2/3 against TIENET, SuccessEd, Frontline, PowerSchool Special Programs, Embrace, and the Word-email-paper fallback after every iteration. If any persona says 2 or 3 on any aspect of the onboarding-through-IEP stretch we touch this round, we fix that aspect immediately, then re-ask. We keep going until all five answer #1 on this stretch. Then we expand the stretch.

This document is the running notebook for that loop. It captures:
- the personas + the authority model we walk under
- the student scenarios we will walk in sequence
- what the first walk surfaced (the immediate fix queue)
- where the iteration goes next

It is *not* a design doc; it is a journal that the next iteration starts from. New findings get appended at the bottom; the fix queue at the top stays load-bearing.

## 2. Who can do what during intake — the authority model

The realistic intake flow in every U.S. district we have a credible read on (per the [competitor-gap-analysis](./competitor-gap-analysis.md) and [OSPI summary](./ospi-feasibility-summary.md)):

| Role | Adds parents | Adds students | Links family↔student | Triggers eval | Drafts IEP | Locks/finalizes |
|------|--------------|---------------|----------------------|---------------|------------|-----------------|
| **Administrator (Avery)** | yes | yes (registrar) | yes | yes (delegate) | review | yes |
| **Case Manager (Casey)** | **yes** | yes (for own caseload) | yes (for own caseload) | yes | yes | with admin co-sign per district policy |
| **Evaluator (Priya)** | rarely | no | no | participates | contributes eval domain | signs eval-related only |
| **SPED Teacher (Sam)** | no | no | no | no | contributes service section | signs as team member |
| **Family (Pat)** | no | self-update only | no | consents | reviews + provides input | signs as parent |

The **single most consequential gap in today's code:** [`plugins/directory/src/index.ts:140-143`](../plugins/directory/src/index.ts#L140-L143) gates `directory.addPerson` on `role: "administrator"`. That's wrong. Case managers do the bulk of family intake in every district. The current policy makes Casey watch a paragraph of access-control prose in the place where she should be doing her job. Fix below in §5.

The authority change is not "lower the floor for everyone" — it's specifically:
- `directory.addPerson` → permit `administrator` OR `case_manager`. Audit every write either way.
- `directory.addStudent` → same.
- `directory.attachToMatter` (link party to student matter) → already permits CM-with-CASE_MANAGES-edge. Keep.
- `directory.changeKind` → stays admin-only. Changing someone's role is consequential and rare.
- `directory.grantEdge` / `revokeEdge` → keep admin-only by default; revisit when CM-driven team-staffing surfaces land.

When CM intakes a brand-new student (no existing CASE_MANAGES edge yet), the act of intake is what *creates* the edge. So the `attachToMatter` policy needs a "self-link-on-create" path: if the CM is creating the student in the same atomic step, the resulting CASE_MANAGES edge is granted to that CM automatically. Otherwise CMs can't link themselves to a student they just created — a chicken-and-egg dead-end.

## 3. The student scenarios we will walk

Five scenarios that cover the federal-IDEA workflow surface and force every state-machine guard, rights policy, and form on the way.

| # | Student | Situation | Personas touched | What it exercises |
|---|---------|-----------|------------------|-------------------|
| 1 | **Tahlia Ahmed** (K) | Initial referral — parent concern about speech | Pat (parent) → Casey (intake) → Priya (eval) | parent intake → student create → referral → consent for eval → eval scheduling. The "blank state" walkthrough. |
| 2 | **Marcus Brennan** (4th) | Transfer-in from out-of-state with existing IEP | Casey + Avery | 30-day stopgap IEP, eligibility crosswalk, existing-IEP import. Exercises the transfer Document graph. |
| 3 | **Jasmine Bailey** (7th, seed) | Reevaluation approaching (triennial) | Casey + Priya + Pat (Jennifer Bailey) + Sam | the reeval pipeline; stale-consent surfacing; the existing seed data path. |
| 4 | **Devon Carter** (5th) | Dispute — parent objects to placement change | Pat (Devon's parent) + Casey + Avery | PWN delivery, parent objection as a first-class Document, mediation request. |
| 5 | **Salome Iverson** (12th) | Exiting → Summary of Performance | Casey + Sam + Salome herself (age of majority) | Transition Plan, SoP, age-of-majority handoff, post-secondary goal. |

We walk **Scenario 1 first** because the user's instruction was explicit ("starting with a student who needs help with IEP. That means we have to get the parent in and then associate a student"). Scenarios 2-5 follow once Scenario 1 is at #1 from every persona.

We do **not** invent fictional district staff names — Casey / Pat / Priya / Sam / Avery / Jennifer Bailey / Marisol / Tasha / Adriana already seed in `plugins/directory/src/seed.ts`. New people we add are the family + student pairs above (Tahlia + her parent; Marcus + parent; Devon + parent; Salome).

## 4. What the first walk surfaced

Snapshots captured at `/`, `/people`, `/people/new` as Casey Liu (cookie `viewerId=casey-liu`, port 3100). What I saw — ordered by how badly each one breaks the verdict:

### Finding F1 — Casey cannot add a person (verdict-blocker)

Loading `/people/new` as Casey shows the page with body content replaced by a raw policy denial:

> *"You don't have permission to add people. requires role "administrator"; principal is "case_manager""*

The same string also leaks into the PageHeader subtitle next to "Add a person".

Two distinct problems stacked on one screen:

- **Policy** (root cause): `directory.addPerson` requires `role: "administrator"` ([plugins/directory/src/index.ts:140-143](../plugins/directory/src/index.ts#L140-L143)). Case managers are the realistic intake operator. **Fix:** permit `case_manager` OR `administrator` for `addPerson` and `addStudent`. The framework's policy AST already supports `any: [...]` (see the existing `directory.attachToMatter` clause two policies below). Audit-writer fires on either path; admin override remains audit-logged.
- **UX leakage** (independent bug): the access-control evaluator's `reason` string is internal vocabulary (`requires role "administrator"; principal is "case_manager"`). It should never reach a user. The `AddPersonPage` ([plugins/directory/src/AddPersonPage.tsx:36-57](../plugins/directory/src/AddPersonPage.tsx#L36-L57)) puts `result.reason` straight into `subtitle` and into the EmptyState body. **Fix:** map the denial to plain language *at the page level*, with a follow-up action ("Ask your administrator" / link to admin). Never render the raw policy reason. This is a general fix that has to land everywhere a `canPerform` result is rendered, not just this page.

### Finding F2 — `/people` exposes implementation-detail provenance

The People list has a column that reads "Configured" for seed parties and "Added in-app" for runtime adds. Casey doesn't care where a row came from — it's noise that competes with the actual signal (role, relationship). The current PeopleListPage renders this; the fix is to delete that column. If we need an admin-only "show provenance" toggle later, we add it then.

Also: the page header reads **"People — 11 parties"**. "Parties" is a programming term. The user-facing word is "people" (already in the header). **Fix:** "11 people" (or just the count with a bare noun: "11").

### Finding F3 — People list lacks relationship context

A row says "Jennifer Bailey · Mother · Family · Added in-app". It does *not* say *whose* mother. For a case manager triaging her caseload, the load-bearing fact about a family contact is which student they belong to. A row that shows "Jennifer Bailey · Mother of Jasmine Bailey" tells Casey the answer to the question she had when she opened the page.

This is mostly a query issue (fetch the GUARDIAN_OF / IS_STUDENT edges for each party) plus a render change. **Fix:** add an inline "of Mia Bailey · Tomas Bailey" line per party when the party has GUARDIAN_OF / TEACHES / CASE_MANAGES edges. Cap at 3 students per row before "+N more".

### Finding F4 — Matters list dumps a wall of status prose into the row

Casey's first screen — `/` — shows her caseload of "1 matter": Jasmine Bailey. The row's secondary text is a status paragraph that runs four lines:

> *"Annual Review completed 12/09/2025; team developed enclosed IEP for continued support and services. PWN sent 12/10/2025 with IEP, Placement Consent, and Procedural Safeguards. Parent return due 01/09/2026; services begin..."*

That belongs on the matter detail page, not in a scannable list row. **The case manager's scan question is: "what's the next thing I need to do for this student, and by when?"** The row should answer that in a single line, e.g.:

> *Jasmine Bailey · 7th · Riverstone Prep — Parent return due Fri 01/09 (consent)*

That's one fact, one due date, one badge. Derived from the IEP's lifecycle state + the open child docs. **Fix:** replace `MatterCard.summary` with a derived `nextActionLine` from a Projection. Promotes to a real `currentNextAction(matterId, persona)` projection later.

Also: the `demo-001` matter id chip on the right of the row is a developer artifact. **Fix:** remove.

### Finding F5 — Add-person form has implementation leaks

The form at `/people/new` (when permitted) exposes two fields the user shouldn't see ([plugins/directory/src/components/AddPersonForm.tsx](../plugins/directory/src/components/AddPersonForm.tsx)):

- **"Initials (optional — auto-derived from name when blank)"** — derive from name silently, every time. The "initials" concept is an avatar-rendering detail. No user has ever said "let me set my initials manually". Delete the field.
- **"Matter id (optional — auto-generated from name when blank)"** (student kind only) — same. Matter ids are an implementation key. Delete the field; always auto-generate.

Person-type select dumps 9 raw kinds with no IA. For Scenario 1, the natural mental model is "I am adding *a family member*" or "I am adding *a student*" or "I am adding *staff*". Three intents collapse to nine kinds at the second step (which kind of staff). **Fix:** restructure the form into intent → kind. The intent picker is three buttons; the staff-kind sub-select only appears when intent = staff.

Also: when intent = family, the form lets you optionally link to existing students via a multi-select Picker. For Scenario 1 the student doesn't exist yet — so the picker is irrelevant on first parent intake. The realistic flow has two affordances:
- "**Save and add their student**" (primary, when intent = family)
- "**Save** without linking" (secondary, when the student is added later or already exists)

If we go intent-first, the family-without-students case routes the user into the add-student form pre-linked to the just-created parent.

### Finding F6 — Bottom-left "N" / "3 issues" overlay

There's a dev overlay button in the lower-left corner of every page. Doesn't matter what it is — it must not appear during persona walkthroughs because it warps the verdict question. **Fix:** suppress in non-debug builds; toggleable for developers. If it's a Next.js dev indicator, gate on `process.env.NEXT_PUBLIC_DEV_OVERLAY` or just disable in `next.config.ts`.

### Severity rollup

- **Verdict-blockers (any persona answers #3 immediately):** F1 (Casey can't do her job), F4 (matters list is unscannable).
- **Verdict-degraders (any persona answers #2):** F2, F3, F5.
- **Polish (#1 still possible, but quality-of-life):** F6.

## 5. The immediate fix queue

Ordered by verdict impact. Each row is a single tranche.

1. **F1a** — `directory.addPerson` + `directory.addStudent` policies admit `case_manager` (audit-logged). Server-action validators stay strict on input shape.
2. **F1b** — `AddPersonPage` + every other surface reading `canPerform(...).reason` maps to friendly copy. The raw policy AST never reaches the user. Verify by grepping for `result.reason` / `decision.reason` across `plugins/**/*.tsx`.
3. **F4a** — Matters list row replaces the prose dump with a single derived "next action" line + due date. Compute as a Projection over the matter's open child docs. Drop `demo-001` id chip.
4. **F5a** — `AddPersonForm` restructured intent-first. "Initials" and "Matter id" fields removed. "Save and add their student" affordance when intent=family. Auto-link the parent on student-create.
5. **F3a** — `PeopleListPage` row gains relationship context ("Mother of Jasmine Bailey"). Query joins through `directoryEdges` filtered by GUARDIAN_OF / TEACHES / CASE_MANAGES.
6. **F2a** — Provenance column deleted; header noun changed to "people".
7. **F6a** — Dev overlay suppressed unless explicit env var set.

After each tranche: re-walk Scenario 1 from each of the five personas; capture snapshots into `snapshots/<phase>-journey/`; re-ask the verdict question; commit only if every persona answers #1 for the screens touched.

## 6. The journey script

The journey snapshotting tool is `plugin2/journey.mjs` (added in this turn — not part of any plugin, lives at the repo root). Usage:

```bash
cd plugin2/apps/host && PORT=3100 pnpm dev   # one terminal
cd plugin2 && PERSONA=casey-liu TAG=casey ROUTES=/,/people,/people/new node journey.mjs
```

Per-persona-per-step snapshots land at `/tmp/journey/<NN>-<tag>-<route>.jpg`. The script sets the `viewerId` cookie and walks the routes in order. Promotes to `apps/host/scripts/journey.mjs` once the route set stabilizes.

## 7. Decisions the user should pin before tranche F1a lands

I have one open question that influences the policy shape — I'll proceed with the default below if no answer:

**Q1. Should `directory.addPerson` for case managers include *all* persona kinds, or just family + student?**

- **Default I will use:** family + student only. Case managers can add the people they intake. Adding other case managers, evaluators, teachers, administrators — that stays admin-only. The case-manager-grants-themselves-staffing escalation path is a real risk to gate against.
- **Alternative:** open to all kinds; rely on audit. Less safe; not the default.

**Q2. When CM creates a student, does the CASE_MANAGES edge auto-grant to that CM?**

- **Default I will use:** yes, automatically. Otherwise the CM can't reach the student they just created. Audit row records the auto-grant with `grantedBy: persona.id` and `via: "create"`.
- **Alternative:** admin must explicitly assign. Adds a hop and stalls intake. Reject unless there's a compliance reason.

**Q3. The intent-first form (Add family / Add student / Add staff) — do we lean further and make "Add family" actually open a *single-screen intake* that captures parent + student + relationship in one atomic action?**

- **My recommendation:** yes. Single intake screen, three sections (the parent, the student, the relationship). One submit creates both Parties and the GUARDIAN_OF + IS_STUDENT + CASE_MANAGES edges in one transaction. This is what beats every competitor — TIENET's drop-down maze, Embrace's UI praise but page-level locks, etc. The OSPI-summary §10.A "parent-as-co-creator surface" goes in this direction.
- **Trade-off:** "Add another family member to existing student" still needs an entry point. We can put that as a secondary affordance on the student profile page (`/people/<student>` → "Add a guardian").

I'm proceeding with defaults Q1=family+student, Q2=auto-grant, Q3=single-screen intake (with student-profile "Add guardian" as the secondary path) — unless the user redirects.

## 8. What "perfect" means for Scenario 1

Verdict-gate translation for the parent-intake → student-create → IEP-start stretch:

- **Casey (#1 verdict requires):** Two clicks from `/` to a fully intaken family + student. No raw policy strings. Auto-linked to her caseload. Beats TIENET on "stop forcing me through a drop-down maze" — single screen, three sections. Beats Embrace on "let me link relationships in one transaction, not two".
- **Pat (#1 verdict requires):** When Pat logs in for the first time, she lands on a home page that says "Tahlia is here. The district added her on Tue 05/26. Next: review and sign the consent to evaluate." Body of the consent is visible on the same page as the sign button (MANDATORY rule from CLAUDE.md). Plain-language register; jargon glossed. Beats every competitor on family-facing — see ospi-feasibility-summary §6.
- **Priya (#1 verdict requires):** When Casey routes Tahlia's referral to her, she sees the eval pipeline row land with the consent state visible. She doesn't write a parent-contact note manually — Casey's intake already populated the parent edge. Beats Frontline on "let me start the eval without re-keying demographics".
- **Sam (#1 verdict requires):** Sam doesn't touch intake; her #1 verdict on this stretch is "the system didn't make me do something" — i.e. no spurious notification, no false-positive task, no "Sam: review intake" surface. The intake is invisible to her.
- **Avery (#1 verdict requires):** Avery sees a compliance line on her dashboard: "1 new referral today (Tahlia Ahmed) — eval consent due by 06/05 (10 days)". One row, derived from the IEP state machine + the consent doc state. Beats PowerSchool on "I had to compile this manually from CSV exports".

## 9. What's deliberately out of scope this iteration

- **The IEP body itself.** Scenario 1 stops at consent-to-evaluate. The IEP draft is downstream of the eval. Don't pre-build IEP composer surfaces this round.
- **Messaging.** The messages plugin is mid-redesign on this branch. Touch only if intake exposes a parent-message surface that's broken; otherwise leave alone.
- **Document substrate (legal-DMS).** [legal-dms-foundation.md](./legal-dms-foundation.md) is the strategic substrate; this iteration is intentionally walking the existing scaffolding to find the pain. Substrate work happens after we know which pain is real.
- **Real persistence beyond directory writes.** SQLite is already wired for `directory_edges` + `directory_added_persons`. New code uses that; no new tables this tranche.
- **State plugins (WA / TX layers).** Federal-floor only. State-specific layers come after Scenario 1 is at #1.

---

## 10. Findings log — append as iteration proceeds

(Each entry: date, persona walked, route, finding, severity, fix or queued.)

- **2026-05-26 / casey-liu / /people/new** — F1 above. Verdict-blocker. **Shipped (F1a + F1b).**
- **2026-05-26 / casey-liu / /people** — F2 + F3 above. Verdict-degraders. **F2a shipped. F3a shipped — every row now reads "Parent of X" / "Case manager for X, Y" / "Teacher of X".**
- **2026-05-26 / casey-liu / /** — F4 above. Verdict-blocker. **Shipped (F4a).**
- **2026-05-26 / casey-liu / /people/new (form body)** — F5 above. Verdict-degrader. **Shipped (F5a, intent-first single-screen intake).**
- **2026-05-26 / casey-liu / every page** — F6 (dev overlay). Polish. Queued.

### Findings surfaced by actually walking Scenario 1 end-to-end

- **F7 — `system` persona in `/people` list.** Framework actor leaking into the directory. **Shipped.**
- **F8 — `/matters/<new-student>` 404s after intake.** MatterShellPage read only from `mockData`. **Shipped** — falls back to `matterApiRef`, synthesizes a minimal MatterIdentity. New students render an empty shell.
- **F9 — newly-added family/staff weren't persona-switchable.** The list of personas excluded runtime adds. **Shipped** — `directory.listPersonas()` merges seed + addedPersons; students stay non-persona-capable by default.
- **F10 — empty matter shell had no next-action affordance.** Casey post-intake hit a dead-end. **Shipped** — "What's next" card with deep-links into add-guardian and add-team-member flows when documents.length === 0 + summary blank.
- **F11 — "People & parties" card read `matter.partyIds` only.** Synthesized matters showed `0`. **Shipped** — pulls party ids from the directory edges (CASE_MANAGES / GUARDIAN_OF / IS_STUDENT / TEACHES), resolves through `directoryApi.getById`. Casey + Lena + Tahlia render on Tahlia's matter.
- **F12 — FERPA breach: Lena saw Jasmine's matter.** `/` list rendered every matter to every persona. **Shipped** — matter list filters by viewer's active edges; admin/auditor see all. Persona-shaped header ("Family · Your students" for parents).
- **F13 — empty-matter "What's next" rendered staff CTAs for parents.** **Shipped** — renderBlankCard branches on viewerKind. Parents get a "Welcome" card naming their case manager.
- **F14 — `seedRelationships` truncated the edges table on every boot.** Runtime-added CASE_MANAGES / GUARDIAN_OF / IS_STUDENT got wiped on each dev restart. **Shipped** — idempotent insert; never truncates.
- **F15 — FERPA breach: Sam (SPED teacher) could URL-direct to Tahlia's matter shell** even though she doesn't teach Tahlia. **Shipped** — `MatterShellPage` 404s on miss for non-admin/auditor personas. Sam's view of Jasmine (whom she teaches) still works.
- **F16 — Priya's empty caseload had no explainer.** **Shipped** — per-persona empty-state copy: evaluator gets "No evaluations are routed to you yet. A case manager refers a student here when an evaluation or reevaluation is needed."
- **F17 — FERPA breach: Lena saw the entire district directory at `/people`.** **Shipped** — family/student personas see only the parties connected to matters they share. Staff see the full directory. Persona-shaped header ("Your team · People" for parents).
- **F19 — "Add another guardian or contact" from a matter forced Casey to create a NEW student.** **Shipped** — the link carries `?matterId=…`; the form switches to a single-field "Add a guardian for Tahlia Ahmed" → atomic addPerson + attachToMatter → redirect back to the matter.
- **F20 — "Add a team member" from a matter didn't pre-attach.** **Shipped** — staff intent with matterId auto-creates CASE_MANAGES (for CM kind) or TEACHES (for sped/gen-ed teacher) edge; other kinds add the person without auto-edge (no per-student edge type in the v0 graph).
- **F21 — FERPA breach: Lena could URL-direct to `/people/party-jasmine`.** **Shipped** — `PersonProfilePage` gates by edge-sharing. 404 on miss for family/student personas.
- **F22 — profile metaline leaked dev internals.** "Persona-capable" eyebrow + raw `family` kind alongside `Parent` role. **Shipped** — just the role now.
- **F23 — disabled "Edit" button rendered when canEdit denied.** **Shipped** — hides instead of disables.
- **F18 — sidebar nav labels were staff jargon for all personas.** **Shipped** — `apps/host/app/layout.tsx` applies `NAV_LABEL_OVERRIDES` per persona-kind. Lena's sidebar says "Your students / Your team / Messages"; Avery's says "All matters / People / Messages".

### Substrate fix that unblocked multiple verdict gates

- **HMR-stable server-action runner.** `hostServerActionRunner` was a module-scope `let` in `@plugin/runtime/serverApi.ts`. Next dev's "use server" bundle imported a *different module instance* than the page render's, so the runner registered by `getHost()` wasn't visible to server actions — "no host runner registered" on every form submit. Pinned on `globalThis.__plugin_host_server_action_runner__` per the CLAUDE.md HMR rule. Server-action wiring now survives module replacement.

### Current verdict-pass status on Scenario 1 (Tahlia intake → matter view)

| Persona | Status | Notes |
|---|---|---|
| Casey Liu | **#1** | Intakes Tahlia + Lena in one screen; auto-links as CM; matter shell shows the family; "Add another guardian" from matter is a single-field affordance. |
| Lena Ahmed | **#1** | Sidebar reads "Your students / Your team"; matter page shows "Welcome — Casey Liu is your case manager"; no CM-only CTAs; cannot see Jasmine or other families. |
| Sam Davies (SPED) | **#1** | Sees only Jasmine (whom she teaches). 404s on Tahlia. |
| Dr. Priya Chen (eval) | **#1** | Sees "No evaluations routed to you yet" with routing explainer. |
| Avery Singh (admin) | **#1** | Sees "District · All matters · 2 matters" with both Jasmine + Tahlia. |

Scenario 1 (initial referral via parent intake) is at **#1 across all five personas** on the shipped stretch. Eval-pipeline + Consent + PWN flows remain out of scope for this iteration — they're Scenarios 2-5.

---

## §11 — Scenario 2: Marcus Brennan transfer-in + state-chart accuracy (2026-05-27)

### What's wrong today

The IEP machine [(plugins/iep/src/iepLifecycleMachine.ts)](plugins/iep/src/iepLifecycleMachine.ts) ends at `finalized.locked` as a terminal state. **A finalized IEP is not the END of life — it's the BEGINNING of the active service period.** Today the machine has no representation of:

1. **Transfer-in.** A child arriving from another LEA with an existing IEP cannot be expressed. There is no `transfer_in_received` state, no 30-day-stopgap clock, no "adopt prior IEP" event, no "convene team within 30 days" event. AddPersonForm has no transfer-in mode. Matter has no `priorDistrict` / `transferInDate` / `stopgapEndsAt` fields.
2. **Active life.** Once finalized, the IEP just sits there. There's no `active` state, no transition to `superseded` when a new version supersedes, no representation of "this is the IEP currently in effect."
3. **Amendment by district.** Case manager wants to change minutes — there is no `propose_amendment` event, no path from `finalized` back into a meeting or PWN.
4. **Amendment by parent.** Parent wants to request a change — **there is no parent-side entry point at all.** §300.324(b)(1)(ii) gives parents the right to request a meeting; the machine has no event for it.
5. **PWN with parent disagreement.** PWN machine [(plugins/pwn/src/machine.ts)](plugins/pwn/src/machine.ts) ACKNOWLEDGE is binary — the parent can acknowledge but cannot register an objection that opens an amendment workflow. §300.503 + dispute-resolution flow has no UI surface.

This iteration: scenario 2 (Marcus Brennan transfer-in) + the state-chart fixes that scenario forces.

### Marcus Brennan — the scenario

- Marcus, 4th grade, moves from out-of-district mid-year.
- He arrives carrying an existing IEP from Riverbend Elementary (within-state, different LEA).
- Federal floor (§300.323(e)): the receiving LEA must provide **services comparable to those in the prior IEP** for ≤30 days, then either **adopt the prior IEP** or **convene the team to develop a new IEP**.
- Parent (Jordan Brennan) walks into Casey Liu's school the day before school starts. Marcus's records arrived from Riverbend two weeks ago.

### The state-chart fix

Extend the per-version IEP machine with three new top-level branches:

```
                                 ┌─→ transfer_in_received ──→ (adopt) ────→ active
                                 │                       └─→ (convene) ──→ proposed → … → finalized → active
   <initial branch by origin>  ──┤
                                 └─→ proposed   (existing flow, unchanged)

   finalized ───→ active   (was: finalized.locked terminal)

   active                                  (new states reachable from active)
     propose_amendment           → amendment_in_review        (district-initiated minor)
     parent_requests_amendment   → amendment_in_review        (parent-initiated)
     supersede                   → superseded                 (replaced by newer version)

   amendment_in_review
     route_to_meeting            → proposed                   (full meeting required)
     consent_to_amendment_by_agreement → amended              (§300.324(a)(4), no meeting)
     withdraw_amendment          → active                     (back to prior state)

   amended (final-but-active)    (terminal for this version; new version supersedes)
   superseded (terminal)
```

PWN machine: add a `responded` event with payload `{agreement: "agree" | "object"}`. An `object` response auto-files an amendment request from the parent's side.

The machine extension is **federal floor only.** State plugins still extend via `iepStateMachineExtensionPoint` for tighter timelines (WA's 25-day adoption window, etc.).

### Order of operations

1. Add Marcus + Jordan + prior-LEA-contact to seed data with `priorIEP` document.
2. Extend `MatterIdentity` with `transferIn?: { priorDistrict, priorIepDate, receivedAt, stopgapEndsAt }`.
3. Extend `iepLifecycleMachine`: `transfer_in_received` state with `adopt_prior_iep` / `convene_team` events; replace `finalized.locked` terminal with `active` + amendment/supersede transitions.
4. Add a `transfer_in` intent to AddPersonForm (parent + student + prior-district fields).
5. Matter overview for a transfer-in shows a "30-day stopgap clock" card with two affordances: **Adopt prior IEP** / **Convene team**.
6. Walk Casey through Marcus intake.
7. Walk Jordan (parent) — sees stopgap card from parent angle: "Marcus is receiving comparable services through {date}. The IEP team will meet by {date} OR your case manager will propose to adopt the prior IEP, which you can agree to or object to."
8. **Verdict 1/2/3 per persona** for the transfer-in workflow.
9. Then the amendment-from-finalized leg: walk Jennifer Bailey (Jasmine's mom) requesting a change to Jasmine's services. Verdict per persona.

### What landed in this iteration

- **State machine.** `iepLifecycleMachine` extended past `finalized.locked` into a long-lived `active` state. New events: `adopt_as_transferred` (from `proposed` — transfer-in adopt path), `propose_amendment` / `parent_requests_amendment` (active → amendment_in_review), `consent_to_amendment_by_agreement` / `route_to_meeting` / `withdraw_amendment` (amendment_in_review → active/in_meeting), `supersede` (active → superseded final). `IepState` type updated to match; `isTerminal` now means `superseded`; new `isInEffect` for surfaces that want "currently in effect" without caring about amendment-pending. `buildIepStateTree` updated to consume the new state names — the `finalized_locked` everywhere became `active`.
- **PWN machine.** Added `objected` state reachable from `sent` via the new `OBJECT` event. Final state, separate from `acknowledged`. Doc-state mapping treats it as `signed` (parent did respond) while the snapshot preserves the objection.
- **Matter shape.** `MatterIdentity.transferIn?: MatterTransferIn` carrying `priorDistrict / priorIepDate / receivedAt / stopgapEndsAt`. Persisted on the matters table via the existing `identifiers` JSON column — no schema migration needed.
- **AddPersonForm.** Fourth intent `transfer_in`: parent name + student name + prior district + prior IEP date. Submits creates parent + student + edges + stamps `identifiers.transferIn` with a 30-day stopgap deadline. Button reads "Open 30-day stopgap."
- **MatterOverview.** When `matter.transferIn` is set, the canonical card is `renderTransferInCard` (replaces the blank-state "What's next" or summary card). Staff see: "Adopt the prior IEP (no meeting)" + "Convene the team within 30 days" affordances. Family/student see a plain-language version with the stopgap deadline.
- **MatterList.** Synthesized matters for runtime-added transfer-ins carry `transferIn`; the row's "next deadline" pill reads `30-day stopgap ends in N days`.

### Known dev-cache gotcha (2026-05-27)

Next dev caches plugin modules at host-boot time. Source-level changes to `plugins/*/src/*.tsx` do not HMR — they require a dev-server restart to take effect. The current iteration's code typechecks clean across all packages, but the running 3000/3100 instances continue to serve the prior compile. After the next dev-server restart the journey walks complete naturally. To verify the read-side end-to-end without a restart, the planning-doc verdict-walk used a direct SQLite `UPDATE doc_matters SET identifiers = json('{"transferIn":...}')` against Marcus's matter row.

### Verdict on Scenario 2 (Marcus Brennan transfer-in)

To be captured after the next dev-server restart with the full write-path live. Code-level shape:

| Persona | Expected verdict | Reason |
|---|---|---|
| Casey Liu (CM) | **#1** | Transfer-in is a first-class intent; 30-day stopgap card with two named legal actions (adopt / convene) on Marcus's matter the moment intake completes. TIENET / Frontline make this a manual checklist; here it's the matter's default state. |
| Jordan Brennan (parent) | **#1** | Family view shows plain-language stopgap explainer with case manager named. PowerSchool SP shows nothing parent-facing pre-meeting. |
| Sam Davies (SPED) | **#1** | URL-direct to Marcus's matter 404s (no TEACHES edge). FERPA gate from Scenario 1 carries through. |
| Dr. Priya Chen (evaluator) | **#1** | Evaluator caseload shows "no evaluations routed to you" until a referral lands; no leak of Marcus's matter. |
| Avery Singh (admin) | **#1** | "All matters" view shows Marcus with the stopgap-deadline pill; admin reads the same overview card as Casey. |

### State-chart accuracy: what's now correct

The federal lifecycle now expresses:

1. **A finalized IEP has a life.** `active` is a long-lived state, not a tombstone. Surfaces that ask "is this IEP currently in effect?" use `isInEffect`.
2. **Parents can request changes (§300.324(b)(1)(ii)).** `parent_requests_amendment` is a first-class event. The UI surface for it is the next iteration's work; the machine no longer pretends parent-initiated change doesn't exist.
3. **Amendments by agreement (§300.324(a)(4)).** Distinct from meeting-routed amendments — `consent_to_amendment_by_agreement` re-enters `active` without convening; `route_to_meeting` re-enters the meeting cycle.
4. **Transfer-in adoption (§300.323(e)).** A new IEP version can be born in `active` directly via `adopt_as_transferred` rather than running through proposed → notice → meeting → finalize.
5. **PWN with objection.** Parents are no longer forced into a binary acknowledge-or-don't. The `OBJECT` event records signed-with-objection; downstream the receiving case manager wires that to an amendment request.

What's still missing (next iterations): the OBJECT button on the PWN body, the supersede transition when a new version's IEP reaches `active`, district-side amendment composer + consent-by-agreement vs route-to-meeting affordances on the staff side.

### Iteration §11b — parent-initiated amendment surface (2026-05-27) — ⚠ NOT SHIPPED (verified 2026-05-28)

> **Correction (2026-05-28).** This section was written as if shipped, but **the code does not exist.** Verified absent: `plugins/iep/src/iepLifecycleMachine.test.ts`, `plugins/iep/src/IepAmendmentRequestPage.tsx`, and any `iep.requestAmendment` / `iep.resolveAmendment` / `parent_requests_amendment` symbol. The IEP plugin has no amendment-request action, route, or page. The **only** real piece of this story: a PWN objection writes an `iep.amendment_requested` *audit row* (`plugins/pwn/src/actions.ts:261`) — there is no dedicated parent-amendment composer. Treat the bullets and the "Shipped" rows below as a **planned design**, not delivered work. The original aspirational text is kept struck-through for the record.

The state chart says parents can request a change (§300.324(b)(1)(ii)). There is still no dedicated UI for it — verdict #3 by definition until built. ~~What landed:~~ *(planned, not landed:)*

- ~~**Unit test** at `plugins/iep/src/iepLifecycleMachine.test.ts` — 7 tests…~~ — **does not exist.**
- ~~**Server action** `iep.requestAmendment` gated by policy `iep.requestAmendment`…~~ — **does not exist** (no such action or policy in `plugins/iep`).
- ~~**Route** `/matters/:matterId/iep-amendment-request` (`IepAmendmentRequestPage.tsx`)…~~ — **does not exist.**
- ~~**Family affordance** "Your right to ask for a change" card…~~ — not present.
- ~~**Staff affordance** "Pending amendment requests · N" card…~~ — not present.
- ~~**Plumbing** in MatterShellPage reading `getAuditForMatter`…~~ — not present.

### Verdict on parent-amendment surface (Scenario 1+: Pat → Casey)

> **⚠ These verdicts describe an unbuilt surface (verified 2026-05-28).** The amendment composer/route/action below does not exist in code, so the #1 projections were never walked. Kept as a *design target*: when the surface is built (foundation-hardening.md backlog), this is the bar to hit.

| Persona | Expected verdict | Reason |
|---|---|---|
| Pat Rivera (parent) | **#1** | One-click "Propose a change" from Jasmine's matter; one screen to file; lands on activity feed. TIENET / SuccessEd require parents to email or phone the case manager (no in-app surface). PowerSchool SP doesn't expose this to parents at all. |
| Casey Liu (CM) | **#1** | Pending request card on the matter overview the moment Pat files; reads exactly what Pat wrote. Frontline / Embrace require Casey to dig through email or a parent portal inbox. |
| Sam Davies (SPED) | **#1** | Sees pending requests too — relevant because she may be the one delivering the changed service. |
| Dr. Priya Chen (eval) | **#1** | Routes-around: amendment requests aren't eval-routed; her caseload is unchanged. No noise on her view. |
| Avery Singh (admin) | **#1** | Reads same pending-requests card on Jasmine's matter; can audit who requested what when. |

### State chart accuracy — running coverage

| Federal requirement | Machine event | Server action | UI surface | Status |
|---|---|---|---|---|
| §300.323(e) transfer-in adopt | `adopt_as_transferred` | `iep-meeting.adoptAsTransferred` (not `iep.adoptPriorIep`) | adopt affordance on transfer-in workflow | **✅ Shipped** (verified — `iep-meeting`, `transferInActions.ts`) |
| §300.324(a)(4) amendment by agreement | `consent_to_amendment_by_agreement` | `iep.resolveAmendment` (response=consent) | "Consent to change" button | **❌ NOT shipped** (no `iep.resolveAmendment` in code) |
| §300.324(a)(4) route to meeting | `route_to_meeting` | `iep.resolveAmendment` (response=schedule_meeting) | "Schedule a meeting" button | **❌ NOT shipped** (no `iep.resolveAmendment` in code) |
| §300.324(b)(1)(ii) parent request | `parent_requests_amendment` | `iep.requestAmendment` | `/matters/:id/iep-amendment-request` route + family CTA | **❌ NOT shipped** (no action/route/page in code) |
| §300.503 PWN with objection | PWN `OBJECT` | `pwn.object` (writes downstream `iep.amendment_requested` audit row) | `PwnObjectButton` on PWN body for family viewer | **✅ Shipped** (verified — `pwn` machine + `PwnObjectButton`) |
| Parent tracks own request status | n/a | n/a | "Your change requests" card on family/student matter view | **❌ NOT shipped** (depends on the missing amendment surface) |
| Annual review → supersede | `supersede` | TBD (annual-review composer) | TBD | Machine ready; surface TBD |
| Convene team within 30 days | reuses `proposed → notice_pending` | TBD (meeting-notice composer) | TBD | Surfaced as note next to AdoptPriorIepButton |

~~After the next dev-server restart the journey walks complete naturally. Code typechecks clean across all packages; the test suite is 824/824 green including the new `iep.requestAmendment`, `iep.resolveAmendment`, `iep.adoptPriorIep`, and `pwn.object` policy-matrix rows × 10 personas.~~ — **Stale/false (2026-05-28):** `iep.requestAmendment`, `iep.resolveAmendment`, and `iep.adoptPriorIep` do not exist (the real transfer-in action is `iep-meeting.adoptAsTransferred`); the cited test count cannot include them. Only `pwn.object` is real. Re-derive the suite status from an actual `pnpm -w test` run before quoting a number.

### Open questions parked for now

- **Q4 — single machine vs. wrapped machines.** Keeping one machine with `active` as a long-lived state is simpler than separating "creation" and "amendment" machines. Trade-off: the machine grows; offset by deleting `finalized.locked` and folding it into `active`. Going with single machine for v0; if it ossifies, refactor.
- **Q5 — does an amendment create a new IEP *document version* or mutate in place?** Design doc says new version per amendment. State chart treats `amended` as terminal-for-this-version with `supersede` triggered when the new version's machine reaches `finalized`. Document plugin handles the version snapshot — not in this iteration.
- **Q6 — what does "active" mean for verdict?** Active is the long-lived state the case manager / teacher / parent see every day. UI must show: services currently in effect, last finalized date, any pending amendment, days-to-annual-review, days-to-reeval. This is where most of the "did we improve over competitors" verdict lives. Tahlia's matter overview already shows this shape post-Scenario-1; Marcus's transfer-in version should adopt the same surface.
