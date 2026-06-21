# IEP document type — full design

**Status:** design — partly shipped. The central claim, the IEP plugin recipe, and the 8-state ARD machine are built; the document-graph topology (§2) and the extension-point surface (§10) are **not yet built** — see the Reality-check.
**Date:** 2026-05-26 · **Reality-checked:** 2026-05-28
**Pairs with:** [document-centric-design.md](./document-centric-design.md) (5 primitives), [document-inventory.md](./document-inventory.md) (24 types), [legal-dms-foundation.md](./legal-dms-foundation.md) (substrate), [plugin-learnings.md](./plugin-learnings.md) (what to lift / what to avoid from plugin/), [foundation-hardening.md](./foundation-hardening.md) (current direction).

---

> **Reality-check (2026-05-28).** Shipped and matching this design: the IEP-as-anchor claim (§1), the IEP type plugin + ARD lifecycle (the 8-state `ardFlow` machine in `plugins/iep-meeting`), document signing + FERPA disclosure. **Not yet built (treat §2 and §10 as "planned," not "designed"):** the document-graph topology with version-pinned parents (`parents=[iepDoc@vN]`) — there is no `parentDocumentId` column on `documents`; and the 12 IEP extension points (`iepSection` etc.) — none are defined in code. The persona-shaped renderer (§9) is currently **binary** (family vs. staff), not the 5-way split described. The §16 tranche list (T4–T16) is dated — early tranches shipped; read it as history, not a forward plan.

---

## 1. The central claim

**The IEP is the gravitational anchor of every IDEA-shaped workflow, and its own state machine IS the workflow of "getting an IEP" — not a separate Meeting workflow that produces one.**

Concretely:

- The states `proposed → notice_pending → in_meeting → reconciled → recess_pending → adjourned_recording → forced_implementation → finalized_locked` belong to the IEP, not to a meeting.
- A meeting is an **Event** that happens *at* the IEP's `in_meeting` state. It annotates the lifecycle; it isn't the lifecycle.
- Every other IDEA-side document (PWN, Initial-Services Consent, Meeting Notice, Meeting Notes, Procedural Safeguards delivery, Progress Report, Transition Plan, Service Log Summary, Modified Lesson, MDR) is a **child of the IEP in the document graph**, pinned to a specific IEP version: `parents = [iepDocId, atVersion: N]`.
- Two narrow exceptions anchor to the student/matter directly, not via the IEP: the **Administrative Data Sheet** (demographics — IEP-orthogonal) and the **IEP itself** (can't reference itself).

This collapses the URL question: every IEP lives at `/matters/:matterId/documents/:iepDocId`, hosting its own body (PLAAFP, goals, services, placement), its own state chart, and every binding action of its lifecycle (Send Notice / Convene / Reach Consensus / Sign).

## 2. The document topology

```
Matter (= Student)
  ├── IEP-v1 ── IEP-v2 ── IEP-v3 ...        (versioned; each amendment is a new version)
  │     │
  │     ├── PWN-1            (parents = [IEP@v1])  announces the proposed v1
  │     ├── Meeting Notice   (parents = [IEP@v1])  notice for the IEP-v1 meeting
  │     ├── Meeting Notes    (parents = [IEP@v1])  record of the v1 meeting
  │     ├── Consent (initial-services) (parents = [IEP@v1])
  │     ├── Procedural Safeguards delivery (parents = [PWN-1])
  │     ├── Progress Report Q1 (parents = [IEP@v1])
  │     ├── Service Log Summary Q1 (parents = [IEP@v1])
  │     ├── Modified Lesson L (parents = [Lesson@vK, IEP@v1])
  │     ├── Transition Plan addendum (parents = [IEP@v2])
  │     └── MDR record (parents = [IEP@v2, BehaviorIncident])
  │
  ├── Administrative Data Sheet   (matter-anchored — IEP-orthogonal)
  └── Communications              (matter-anchored unless about a specific IEP version)
```

**Why version-pinning is load-bearing**:

- Pat consented to `IEP@v1`. If the IEP is amended to `v2` without reconsent, the system surfaces the gap (stale consent → reconsent prompt). Without version pins, the consent silently appears to authorize whatever the current version is — an IDEA violation made invisible.
- A due-process complaint asks "show me the IEP as it was on the day Pat signed." `parents = [IEP@v1]` resolves to a frozen snapshot. Reconstruction from audit is slow and fragile.
- Modified Lesson's value prop is "this scaffolded question cites IEP goal #2 *at v1* — when the IEP advances, the modified lesson goes stale and Sam gets flagged." Lose the version pin, lose the staleness signal.

## 3. The IEP plugin (`plugins/iep`) — what it contributes

Following the `DocumentTypeDefinition` contract established at plugin2 Tranche 10:

```ts
{
  id: "iep",
  displayName: "Individualized Education Program",
  glyph: "🎓",
  source: "district",

  // The IEP's profile schema — every required IDEA §300.320 section.
  profileSchema: iepProfileSchema,  // Zod; see §4

  // The IEP's own state machine — the "getting an IEP" workflow.
  stateMachine: iepLifecycleMachine,  // xstate; see §5

  // Who must sign — function over the doc so signing rules vary by IEP shape.
  signingRules: {
    required: (doc) => derivedSigners(doc),
    optional: (doc) => optionalSigners(doc),
  },

  // Retention — declared per doc type; framework's disposition engine reads it.
  retentionRule: { rule: "permanent" },  // most states; some 5+ yrs post-services

  // Persona-shaped renderer that dispatches by viewer.kind.
  renderer: IepRenderer,

  // Collaborative inline composer (PwnComposer pattern, scaled up).
  composer: IepComposer,

  // The child doc types that can declare parents = [iepDocId].
  // Used by the framework for "what can attach here" affordances.
  childDocumentTypes: [
    "pwn", "meeting-notice", "meeting-notes",
    "consent-initial-services",
    "progress-report", "service-log-summary",
    "transition-plan", "modified-lesson", "mdr",
  ],

  // Rights-graph predicates this type contributes — see §7.
  predicates: [readIep, writeIep, signIep],
}
```

## 4. Profile schema (§300.320 sections, declared once, validated by Zod)

Every IDEA-required section, named with the regulation. State plugins extend; districts configure; the federal floor stays canonical:

- `concerns` — student and parent concerns
- `vision` — student and team vision
- `plaafp` — Present Levels of Academic Achievement and Functional Performance (the narrative grounding)
- `annualGoals` — Measurable Annual Goals (array; each goal has text, baseline, target, measurement cadence, accommodation links, service links, standard-alignment)
- `services` — Special Education Services + Related Services + Supplementary Aids/Services + Program Modifications + Supports for School Personnel (array; each service has type, minutes, frequency, location, provider role, start, end)
- `lreStatement` — Extent of nonparticipation with nondisabled peers (the §300.320(a)(5) explanation)
- `accommodations` — Accommodations for state and district assessments (array; each has rationale + scope)
- `placement` — Placement decision + LRE percentage
- `serviceDates` — Projected initiation, frequency, location, duration
- `transition` — Transition services (16+; or earlier per state) — see [Transition Plan plugin](#15-the-plugin-map-for-iep-process-scope) for the sub-document
- `postSecondaryGoals` — Measurable postsecondary goals (16+)
- `ageOfMajorityNotice` — One-year-before notice
- `progressMeasurement` — How progress will be measured + reported

Each section is a Zod sub-schema. The plugin can register additional sections via [`iepSectionExtensionPoint`](#10-extension-points-the-iep-plugin-exposes).

## 5. The IEP lifecycle state machine

Ported from `plugin/plugins/meetings/src/machines/ardLifecycle.ts` — **lift the state diagram, not the meeting-as-noun framing**.

### Top-level states (8)

```
proposed
   │ (sendNotice — guard: invitees set, notice ≥ 5 days before scheduledAt)
   ▼
notice_pending
   │ (convene — guard: required-role attendance recorded, notice window elapsed)
   ▼
in_meeting   (compound; see substates below)
   │ (reachConsensus — guard: required decisions recorded, all required roles attended)
   ▼
reconciled
   │ (auto: draftPwn fires; transition to next)
   │ (recess — guard: recess window valid, parent agrees)
   ▼                  ▼
adjourned_recording   recess_pending ──(resume)──▶ in_meeting
   │ (sign — parallel sub-machine, one branch per required role)
   │ (finalize — guard: all required signatures collected)
   ▼
finalized_locked
   │
   │ (forced_implementation — guard: parent declined to sign within statutory window;
   │   district-policy + state-floor configurable)
   ▼
forced_implementation
```

### Compound `in_meeting` substates

- `discussing` — open discussion; team records decisions
- `drafting` — the IEP's sections are being edited collaboratively
- `reaching_consensus` — team votes / agrees per section
- `signing` — parallel sub-machine begins (one branch per signer)

### Parallel signing sub-machine

Computed at entry to `adjourned_recording` (not pre-baked in the static chart). One parallel branch per required signer derived from `signingRules.required(doc)`. Each branch has states:

```
awaiting_signature
  │ (sign — agreement: agree | agree_with_exceptions | disagree)
  ▼
signed
```

When all branches reach `signed`, the parent machine transitions to `finalized_locked`.

### Guards — the three-point invariant

Every guard appears in **three places, all consulting the same source of truth**:

1. **Domain guard** — the xstate machine's `guard:` function. Pure; takes `(context, event)`.
2. **Server-action validator** — runs before the action fires; returns deny with a structured reason.
3. **UI gate** — the affordance is disabled/hidden when the guard would deny. Reads the same predicate.

CLAUDE.md anti-pattern #8: never claim enforcement in one layer without enforcing in all three.

### Persistence

Snapshot persisted via `stateMachineRegistry.createOrRestore(machineId, instanceId)`. Storage = the framework's `documentStateMachineSnapshots` table (one table for all document types — keeps the per-plugin reinvention from §17 *Anti-patterns* out).

## 6. The Meeting Event sidecar

A meeting is an **Event** (per `document-centric-design.md` — ephemeral coordination), not a Document.

The `plugins/meeting` package contributes:

- `meetingApiRef` — `scheduleMeeting`, `inviteParticipant`, `recordAttendance`, `convene`, `recess`, `adjourn`
- A small state per meeting: `proposed` → `noticed` → `convened` → `adjourned`
- Calendar push (if `plugins/calendar` is installed)
- Participant management (delegates to `plugins/directory`)
- Reference to the IEP: each meeting carries `iepDocId + atVersion` — the IEP the meeting is about

The IEP's `in_meeting` state queries the active Meeting Event for `attendees`, `decisions`, etc., via the meeting api. The Meeting Event is **subordinate to the IEP's lifecycle**, not the parent of it.

## 7. Rights graph wiring (FERPA primitives)

The IEP plugin contributes three predicates over the four relationship tables that `plugins/directory` already exposes (per the L1a tranche on the progression):

| Predicate | Persona × edge that grants it |
| --- | --- |
| `READ_IEP` | `case_manager` + `CASE_MANAGES → student` · `family` + `GUARDIAN_OF → student` · `special_ed_teacher` / `gen_ed_teacher` + `TEACHES → student` · `student` + `IS_STUDENT → student` (age of majority) · `administrator` / `auditor` universal |
| `WRITE_IEP` | `case_manager` + `CASE_MANAGES → student` · plus `ORGANIZES → meeting` if currently in_meeting · admin override audit-logged |
| `SIGN_IEP` | `(party, role)` matches an entry in `signingRules.required(doc)` AND party has an active edge to the student |

Every gated action goes through `canPerform("documents.iep.read", { documentId, studentId }, principal)` and consults these predicates via the access-control evaluator. The substrate already exists in plugin2; the IEP plugin **declares the predicates and the policies; framework runs them**.

## 8. FERPA-grade audit — `documentDisclosures`

Every IEP read goes through `recordDisclosure({documentId, studentId, accessorPartyId, accessorRole, basis, at})` where `basis ∈ {legitimate_educational_interest, parent_self_inspection, written_consent, audit, court_order}`.

Stored in the framework's `documentDisclosures` table (lands at the L1c tranche). Parent FERPA inspection query: `listDisclosuresForStudent(studentId)` returns every read, by whom, when, under what basis. **Answers 34 CFR §99.32 in one call.**

The recording fires from one place — the framework's document-read path — so a plugin can't accidentally skip the audit by hand-rolling a read. The plugin code never calls `recordDisclosure` directly; the framework does, on every `getDocument` call.

## 9. Persona-shaped renderer

The IEP page renders three columns / surfaces:

### Main column — the IEP body, persona-shaped

Different rhetorical register per viewer (CLAUDE.md anti-pattern #4 — never persona-as-filter; persona-as-reader):

- **Pat (family register)** — plain language; jargon glossed inline; paragraph-shaped. Goals stated as "What we want for [child] this year"; services as "[child] will get …"; accommodations as "On tests and assignments, [child] can…". Citation chips link to the Procedural Safeguards delivery so Pat can see the rights this PWN/IEP triggers. The MANDATORY confirm-with-safer-alternative modal applies on Sign / Acknowledge.
- **Casey (case-manager register)** — ops-shaped. Completion gaps surfaced inline. Edit affordances per section (when state allows). State chart prominent. Next-required-action chip at top ("Send Notice → Pat, due Tuesday"). Conflict surfacing: if a parallel signer's response stalls, Casey sees it as a row in the parallel sub-machine.
- **Sam (sped/gen-ed teacher register)** — classroom-actionable. Accommodations highlighted. Service minutes shown as a daily schedule. "Open Modified Lesson →" link if one exists for tomorrow's lesson. The IEP body is a quick-scan reference, not a full read.
- **Avery (administrator register)** — compliance-shaped. Timeline guards (notice ≥ 5 days, eval within 60, annual review within 365) shown as compliance lines. Per-section completeness as a score.
- **Auditor register** — read-only, audit-trail-prominent.

### State chart panel — same across personas

Renders the IEP's lifecycle through the lifted vertical-timeline primitive (the markup you pasted from MeetingStateTimeline). One row per state; compound `in_meeting` expands into substates; parallel signing-sub-machine expands into one row per signer (`parent will sign`, `lea representative will sign`, etc.). Status dot: done / active / future. Active row carries the next-action CTA.

### Right rail — document graph + people + audit summary

- **Child documents**, grouped by type (PWNs, Notices, Notes, Consents, Progress Reports, Service Logs, Modified Lessons). Each row carries "Open document →" per the MANDATORY (preview chip, full body lives at `/matters/:m/documents/:childId`).
- **People** — required signers + attendees + author with role pills
- **Audit summary** — last N disclosures, full link to `listDisclosuresForStudent`
- **Versions** — version dropdown in the title bar (NetDocs convention); "Compare with v2 →" link

## 10. Extension points the IEP plugin exposes

For state-layer plugins, district-config plugins, AI-assist plugins, future plugins:

1. **`iepSectionExtensionPoint`** — register additional profile sections. TX adds `ardEligibility` section; WA adds `hsbpLink` section. Renderer queries the registry; sections render in declared order. Federal-floor sections stay canonical.

2. **`iepStateMachineExtensionPoint`** — register additional guards, substates, or transitions on the lifecycle. State plugins can tighten timelines (WA: notice ≥ 10 days, not 5), add review-board steps, swap labels (TX: "ARD meeting" → "IEP meeting"). The federal machine stays unaware.

3. **`iepSigningRoleExtensionPoint`** — register additional required signers. State plugins can add a state-mandated signer; district plugins can add a building-level rep.

4. **`iepValidationExtensionPoint`** — register Zod-style predicates that gate `reach_consensus` or `sign`. State plugins enforce state-specific completeness rules without code in the federal plugin.

5. **`iepRendererExtensionPoint`** — register persona-shaped sub-renderers. Future personas (student-self at age of majority, advocate, district-staff, interpreter) get their own register without touching the IEP plugin.

6. **`iepCitationExtensionPoint`** — register citation resolvers. AI-assist plugins use this to ground claims ("this goal cites IDEA §300.320(a)(2)"). The citation chain is queryable: a claim → resolver → cited Document.

7. **`iepAuditEventExtensionPoint`** — register additional FERPA-relevant disclosure event classes. Integration plugins (Medicaid biller, transferring district, SIS sync) declare their disclosure event so the audit trail captures them under a typed basis.

8. **`iepChildDocumentTypeExtensionPoint`** — register additional child document types. Future plugins (e.g., `plugins/parent-input`, `plugins/iep-amendment-request`) declare themselves as IEP children without modifying the IEP plugin.

9. **`iepDerivedFieldExtensionPoint`** — register Projections. "Current placement" projects from `iep.profile.placement`; "Service minutes per week" projects from `iep.profile.services`. New projections plug in without modifying the schema.

10. **`iepTransitionAffordanceExtensionPoint`** — register a UI affordance for a specific transition. Plugins that want to surface a state transition (e.g., a "Reach Consensus" button that opens a custom dialog) register here. State plugins can swap affordances without forking the IEP plugin's renderer.

11. **`iepRetentionExtensionPoint`** — register district-specific retention overrides. Federal default is `permanent`; districts may declare `7 years post-services` (Medicaid-billed) or `state-specific` overrides.

12. **`iepTranslationProviderExtensionPoint`** — register translation providers (machine, certified human, parent-preferred-language native). Each translated copy is its own Document with `translatedFrom: [originalDocId]`. Per CLAUDE.md: i18n is a Document property, not UI chrome.

## 11. Composer discipline

Inline-collaborative, section-by-section. PwnComposer's discipline scaled up:

- Section locks when the team reaches consensus on it. Section unlocks if the IEP is amended.
- Auto-save to a draft version every N seconds; never replaces a finalized version.
- Required fields shown with inline empty-state ("Add the present levels narrative") — never disabled-with-no-explanation.
- The composer reads `state.matches('in_meeting.drafting')` from the xstate snapshot to know what's editable.
- "Reach Consensus →" affordance appears in the composer footer when validation passes; it's the binding-action verb that fires the state transition. Body is on the same surface (the composer IS the body); MANDATORY satisfied.

## 12. Version & amendment semantics

- Each annual review = a new IEP document version (`v1, v2, v3, ...`) — major.
- Each in-year amendment = a new version too — minor; carries `amendmentReason` in profile.
- A new version supersedes the prior. The prior remains queryable forever.
- Child documents pin to the version they were created under. When the IEP version advances:
  - Consent → goes stale; surface a "needs reconsent" prompt to Pat
  - Modified Lessons → go stale; surface a "regenerate?" prompt to Sam
  - Progress Reports → continue tracking the new version's goals from the amendment date forward
  - PWNs → no change; PWN already references the version it announced
- "Compare v1 vs v2" is a Projection that diffs the two profiles. Lives as a built-in.

## 13. Aging / staleness / reminders

These are Projections over the IEP's state + the calendar:

- `annualReviewDue(iepDocId)` — derived from `finalizedAt + 365 days - now`. Surfaces in Avery's dashboard at `< 30 days`, `< 7 days`, `overdue`.
- `consentStale(iepDocId)` — derived from `consent.atVersion vs iep.currentVersion`. Surfaces in Pat's inbox.
- `signaturePending(iepDocId, role)` — derived from the parallel sub-machine. Surfaces in the pending signer's inbox.
- `noticePending(iepDocId)` — derived from `state ∈ {notice_pending}` + scheduledAt. Surfaces in Casey's queue.

Projections are read-only views; the source of truth is the IEP doc + its state-machine snapshot.

## 14. Persistence layout

Inside `@plugin/document` (framework-owned), per [legal-dms-foundation.md](./legal-dms-foundation.md):

- `documents` — id, matterId, type, currentVersion, state, retentionRule, createdAt, ...
- `document_versions` — id, documentId, version, profileJson, createdBy, createdAt, supersedesVersion
- `document_signatures` — id, documentId, version, signerPartyId, role, agreement, signedAt
- `document_audit` — id, documentId, action, actorPartyId, at, metadata
- `document_disclosures` — id, documentId, studentId, accessorPartyId, accessorRole, basis, at  (FERPA §99.32 surface)
- `document_graph` — id, documentId, parentDocumentId, parentVersion, relation  (parents[] / children[])
- `documentStateMachineSnapshots` — id, documentId, machineId, snapshotJson  (one row per (doc, machine); ardLifecycle / consentFlow / pwnFlow all share this)

The plugins **never write directly** to these tables. They call the framework's Document API (`createDocument`, `addVersion`, `signDocument`, `getDocument`, etc.) which writes through. This is the load-bearing seam that prevents the plugin/ failure mode of every module reinventing storage.

## 15. The plugin map for IEP-process scope

| Plugin | Owns | Contributes |
| --- | --- | --- |
| `plugins/iep` | IEP document type | `iepLifecycleMachine`, `IepRenderer`, `IepComposer`, IEP predicates, profile schema, signing rules, retention rule, child-doc declaration |
| `plugins/pwn` *(exists)* | PWN document type | `pwnMachine`, `PwnRenderer`, PWN policies |
| `plugins/consent-initial-services` | Initial-services consent | `consentFlow` machine, `ConsentRenderer`, grant/deny/revoke transitions |
| `plugins/meeting` | Meeting Event type (sidecar) | `meetingApiRef`, participant management, attendance, calendar push |
| `plugins/meeting-notice` | Meeting Notice document type | §300.322 field validation, notice composer, delivery tracking |
| `plugins/meeting-notes` | Meeting Notes document type | collaborative composer, decision recording |
| `plugins/procedural-safeguards` | Safeguards delivery doc | read-only renderer (state-issued body), delivery + acknowledgment tracking |
| `plugins/progress-report` | Progress Report doc | renderer, composer with goal-bound progress fields, period-driven scheduler |
| `plugins/transition-plan` | Transition Plan doc (16+) | renderer, composer, age-trigger validator |
| `plugins/service-log-summary` | Periodic service-log summary | aggregation from sidecar service events, renderer, signer = provider |
| `plugins/modified-lesson` *(L5)* | Modified Lesson doc | renderer, composer, citation chain to IEP fields |
| `plugins/lesson` *(L5)* | Lesson doc (curriculum) | renderer; no composer (published, immutable) |
| `plugins/admin-data-sheet` | Demographics doc (matter-anchored) | renderer, composer, signer = registrar |
| `plugins/communication` | Message / Email / Phone Log types | thread renderer, reply composer, FERPA flag |
| `plugins/mdr` *(optional)* | Manifestation Determination doc | `manifestationFlow` machine, renderer, links to behavior incident |
| `plugins/directory` *(exists, extend)* | Parties + relationship tables | `CASE_MANAGES / GUARDIAN_OF / TEACHES / IS_STUDENT` projection contributions |

## 16. Implementation tranches (recommended order)

(Refines the L1-L7 progression toward this design specifically.)

| Tranche | Lands |
| --- | --- |
| **T1 · Rights graph wiring** | Four relationship tables + projections in `plugins/directory`; seed fixtures; test `canPerform` returns expected `ok`/`deny`. **Prerequisite for everything below.** |
| **T2 · Vertical-timeline primitive** | Delete the SVG `StateChart`. Lift `MeetingStateTimeline` + `buildMeetingStateTree` into `@plugin/ui` as a generic row-tree-to-vertical-thread renderer (matches the markup you pasted). |
| **T3 · `documentDisclosures` table + `recordDisclosure` hook** | FERPA §99.32 backing in the framework's document-read path. |
| **T4 · `plugins/iep` scaffold** | DocumentTypeDefinition, `iepLifecycleMachine` (port of ardLifecycle.ts, refactored as IEP's own machine), `iepProfileSchema`, `signingRules`, `retentionRule`, basic Renderer (no persona register yet). |
| **T5 · Wire IEP to the timeline primitive** | `buildIepStateTree` pure function takes the xstate snapshot → row tree; IEP doc page renders the state chart inline. |
| **T6 · `plugins/meeting` (Event type)** | `meetingApiRef`, simple meeting state, organizer + participant management; Meeting Events annotate the IEP's `in_meeting` state. |
| **T7 · `plugins/meeting-notice` + `plugins/meeting-notes`** | First two child docs of the IEP. §300.322 field validation in `meeting-notice`. |
| **T8 · `plugins/consent-initial-services`** | The FERPA-load-bearing consent type. Wires §99.30. |
| **T9 · Persona-shaped renderer register** | Pat / Casey / Sam / Avery reader sub-renderers for IEP + PWN + Consent. |
| **T10 · Progress Report + Transition Plan + Service Log Summary** | Remaining IDEA child docs. Recipe replicates from T7. |
| **T11 · `plugins/admin-data-sheet`** | Matter-anchored exception (demographics). |
| **T12 · `plugins/communication`** | Message / Email / Phone Log; matter-anchored unless about an IEP. |
| **T13 · `plugins/modified-lesson` + `plugins/lesson`** | The Waypoint differentiator. Citation chain to IEP fields. |
| **T14 · `plugins/mdr` (optional)** | If discipline is in scope. |
| **T15+ · State-layer + district-config plugins** | TX-ARD terminology, WA timeline tightenings, district form variants. Federal-floor stays clean throughout. |

## 17. Anti-patterns to avoid (from plugin/)

**Lift WITH CARE** — take the shape, leave the framing:

- The 13-state ardLifecycle SHAPE → lift as the IEP's own machine, not a meeting's
- The four relationship tables (`caseManagerships`, `familyMemberships`, `teacherAssignments`, `studentPersonas`) → lift the schema; not the meetings-plugin coupling
- PwnComposer's inline-7-field pattern → lift the discipline (composer IS the body), not the standalone PwnSection that fired Send from a drawer
- The three-point invariant pattern (domain guard / server action / UI gate consult the same predicate) → lift the discipline AND test it (plugin/'s `recordingGate` claimed enforcement but only enforced one side)

**DO NOT lift**:

- Per-plugin audit tables — use the document substrate's `auditWriter` always
- Per-plugin state-machine persistence — use the framework's `stateMachineRegistry` always
- Per-plugin signature handling — use the Document substrate's `signatures` always
- The PwnSection drawer pattern — binding action without body is the MANDATORY's first failure mode
- The meeting-as-the-noun framing — IEP is the noun; meeting is the Event that annotates an IEP state
- Bespoke `Post` data shapes for feed / messages / notifications — three near-twins lived side-by-side in plugin/; collapse to one Communication type with subtypes
- "claimed-but-not-enforced" invariant comments — grep for the predicate before relying on the claim; test by introducing a regression that should fail
- Word-boundary regex tricks for quoted-string detection (`\b"use server"\b` never matches)
- Module-scope singletons that hold pool/connection resources — pin them on `globalThis.__yourKey` or HMR leaks them
- Snapshot tests that lock the wrong shape and become a regression anchor — delete the snapshot, never adapt it

## 18. The "extensible enough to solve anything related" surface

Open questions that should resolve via plugins / extension points, **not** by editing the IEP plugin:

- Adding a state-mandated signer → `iepSigningRoleExtensionPoint`
- Tightening a timeline for a state → `iepStateMachineExtensionPoint` (guard override)
- Adding a state-specific section → `iepSectionExtensionPoint`
- Adding a new child document type that should appear in the right rail → `iepChildDocumentTypeExtensionPoint`
- Per-district retention override → `iepRetentionExtensionPoint`
- AI-assist grounded suggestions for goals → `iepCitationExtensionPoint` + a plugin that subscribes to "composer asked for help"
- Plain-language summary for Pat → renderer extension via `iepRendererExtensionPoint`
- A new persona (advocate, student-self, interpreter) → renderer extension; no IEP plugin change
- Translation provider (machine vs human-certified) → `iepTranslationProviderExtensionPoint`
- Integration push to Medicaid biller / transferring district → `iepAuditEventExtensionPoint` (declares the disclosure-event class)
- Per-district custom workflow (e.g., a building-principal review step before consensus) → `iepStateMachineExtensionPoint` (add a substate + transition)
- A district-specific compliance dashboard column → contribute a Projection via `iepDerivedFieldExtensionPoint`

If a future requirement **can't** be satisfied via an existing extension point, the seam widens. The IEP plugin's federal-floor code stays unchanged. CLAUDE.md's four-bullet test (federal tests pass with zero state plugins; state plugins pass against federal without source touch; state-A + state-B coexist; federal alone is usable) is the contract.

## 19. State chart row taxonomy — what each row represents

> **Promotion note.** This section + §20 below are the contract for the `StateTimeline` primitive in `@plugin/ui`. The primitive is type-agnostic — it'll serve a PWN chart, a Consent chart, a Modified-Lesson chart whenever those land. Per CLAUDE.md's lift-when-≥2-surfaces rule, the contract lives in this IEP doc for now (single consumer) and promotes to a standalone `state-timeline-contract.md` when the second consumer lands.

The chart is a hybrid. Most rows ARE backed by an entity in the system; some rows are pure projections that exist because the chart needs them to be honest about what's next. Five row categories total.

### Category 1 — Document-backed rows

The row's primary source is a Document in the document graph. The Document may be the IEP itself, or a child of the IEP pinned to a specific IEP version (`parents = [iepDocId@vN]`).

| Row id pattern | Document type | Source field | Status |
| --- | --- | --- | --- |
| `{iepId}:proposed` | IEP (`type: "iep"`) | `document.createdAt`, `authorPartyId` | shipped |
| `{iepId}:notice-sent` | Meeting Notice (`type: "meeting_notice"`) | child doc's `createdAt`, falls back to `iep.updatedAt` until plugin ships | falls back today |
| `{iepId}:safeguards-delivered` (future) | Procedural Safeguards delivery (`type: "procedural_safeguards"`) | doc's `createdAt` | T10 |
| `{iepId}:pwn-sent` (future) | PWN (`type: "pwn"`) | doc's `createdAt` | exists in plugin2 but not yet linked into the IEP tree |
| `{iepId}:consent-granted` (future) | Initial-services Consent (`type: "consent_initial_services"`) | consent state + `signedAt` | T8 |
| `{iepId}:notes-recorded` (future) | Meeting Notes (`type: "meeting_notes"`) | doc's `createdAt` | T7 |
| `{iepId}:progress-Q1` (future) | Progress Report (`type: "progress_report"`) | doc's `createdAt` per period | T10 |

### Category 2 — Meeting Event-backed rows

The Meeting is an Event (per `document-centric-design.md` §"5 primitives") — ephemeral coordination, not a Document. The Event API gives convene / recess / adjourn timestamps + the attendance list.

| Row id pattern | Source field | Status |
| --- | --- | --- |
| `{iepId}:awaiting-convene` | derived: `iep.state === "notice_pending"` (no meeting Event yet) | derived today |
| `{iepId}:convened` | `meeting.convenedAt` | T6 |
| `{iepId}:reaching-consensus` | `meeting` exists + `iep.state === "in_meeting"` | derived today |
| `{iepId}:recess` | `meeting.recessStartedAt`, `recessEndsAt` | T6 |
| `{iepId}:forced-implementation` | derived: `iep.state === "forced_implementation"` (no entity — terminal) | derived today |

### Category 3 — Signature record rows

Each required signer gets exactly one row, backed by a `documentSignatures` row keyed by `(documentId, partyId, role)`. The parent `signatures` row is a derived count.

| Row id pattern | Source | Status |
| --- | --- | --- |
| `{iepId}:signatures` (parent row) | count over `documentApi.listSignaturesForDocument(iepId)` | shipped |
| `{iepId}:sig:{role}` (one per required signer) | `documentSignatures` row filtered by role | shipped (table exists; rows seeded on finalize) |

### Category 4 — IEP-state-derived rows

These don't have their own entity — they're attributes of the IEP Document (its `state` column, its `profile.finalizedAt`, etc.).

| Row id pattern | Source | Status |
| --- | --- | --- |
| `{iepId}:reached-consensus` | derived: `iep.state ∈ {reconciled, adjourned_recording, finalized_locked, forced_implementation}` | shipped |
| `{iepId}:finalized` | derived: `iep.state === "finalized_locked"`; `profile.effectiveFrom` + `effectiveTo` | shipped |

### Category 5 — Pure forecast / informational rows

No entity backs these; they exist so the chart isn't ambiguous about the terminal step or so it surfaces a useful pointer for a specific viewer kind.

| Row id pattern | Why it exists |
| --- | --- |
| `{iepId}:sig:future-all` | "→ when all required roles signed" — narrative completeness; not clickable |
| `{iepId}:family-rights` (family viewer) | FERPA inspection-rights pointer; could link to `/matters/:m/disclosures` when that surface lands |
| `{iepId}:annual-review` (future) | projection over `iep.finalizedAt + 365 days`; surfaces 30/7/-1 day milestones |
| `{iepId}:triennial-reeval` (future) | projection over `student.fieCompletedOn + 3 years` |
| `{iepId}:consent-stale` (future) | projection: consent pinned to `iep@vN-1` while current is `iep@vN`; surfaces "needs reconsent" |

### Summary count

| Source category | Rows today | Possible rows when all IEP-process plugins ship |
| --- | --- | --- |
| IEP Document itself | 4 | 4 |
| Meeting Event | 5 (state-dependent) | 5 |
| Meeting Notice Document | 1 | 1+ per delivery instance |
| `documentSignatures` records | up to N required + 1 parent + 1 forecast | same |
| Consent Document | 0 | 1-3 (initial-eval / initial-services / revocation) |
| PWN Document | 0 (not yet pulled into the tree) | 1+ per decision |
| Procedural Safeguards delivery | 0 | 1 per delivery |
| Progress Report | 0 | 1 per period (quarterly = 4/yr) |
| MDR | 0 | 1 per discipline event (rare; optional T14) |
| Service Log Summary | 0 | 1 per period |
| Pure projection (no entity) | 1-2 (placeholders) | 4-5 (annual-review, triennial, consent-stale, signature-stale) |

### Architectural implication — how rows actually arrive

The tree consumes from three structurally different sources:

1. **The document graph.** `documentApi.listDocumentsByParent(iepDocId)` (query doesn't exist yet but is the natural seam) returns every Document anchored to this IEP version. One row per child doc.
2. **The Meeting Event sidecar.** `meetingApiRef.getMeetingsForIep(iepId)` (lands T6) returns the Meeting Events about this IEP. The tree builder reads convene / recess / adjourn timestamps directly.
3. **Pure projections.** Staleness, deadline countdowns, "→ when all signed" forecast lines. No entity; computed from (IEP, child docs, current time).

Today `buildIepStateTree` is the monolithic consumer of all three. Once `plugins/meeting`, `plugins/meeting-notice`, `plugins/consent` ship, **each plugin contributes its own row(s) via `iepTreeRowExtensionPoint` (queued in §10)**, and the IEP plugin composes them in canonical order. Same recipe applies to other document types' charts.

## 20. State chart row click semantics

Every row in the chart maps to one of four click behaviors, determined by category (§19):

### 20a · Document-backed rows → navigate to the document page

Whole row is a Link to `/matters/:m/documents/:docId`. The row is the preview; the document page is the read+commit surface.

### 20b · Action-needed rows → navigate to the binding-action surface

These are rows demanding the viewer DO something (Send / Convene / Sign / Acknowledge). Per CLAUDE.md's MANDATORY ("binding actions live on a surface that renders the body of what's being committed"), the action **cannot fire from the chart inline**. Click navigates to the page that renders the body + a confirm-with-safer-alternative modal.

| Action row | Click target |
| --- | --- |
| `Send notice` (viewer = Casey) | `/matters/:m/documents/:iepId` — composer surface for the notice, Send vs Save-Draft confirm pair |
| `Convene the meeting` (viewer = Casey) | `/matters/:m/meetings/:meetingId` — attendance + convene affordance |
| `Reach consensus` (viewer = Casey) | `/matters/:m/documents/:iepId` — drafting surface, body visible, consensus button + confirm |
| `Sign →` (viewer matches the signer-on-this-row) | `/matters/:m/documents/:iepId#sign-as-{role}` — IEP body + sign-with-posture confirm modal |
| `Acknowledge →` (viewer = Pat for a notice) | `/matters/:m/documents/:noticeDocId` |
| `Reconvene →` (viewer = Casey, recess pending) | `/matters/:m/meetings/:meetingId` |

### 20c · Meeting Event-backed rows → navigate to the meeting detail page

Meetings aren't Documents, so they don't use `/documents/:id`. `plugins/meeting` contributes a meeting-detail surface at `/matters/:m/meetings/:meetingId` that holds:

- Meeting metadata (when, where, attendees, organizer)
- Attendance recording UI
- Convene / recess / adjourn affordances (each MANDATORY-gated)
- Decisions captured during the meeting
- A link to the IEP the meeting is about

All meeting-Event rows click through to this surface.

### 20d · Signature rows → navigate to the IEP page, signatures anchor

Signatures aren't their own Documents — they're rows on `documentSignatures`. The natural detail surface is the IEP page anchored to its signatures section.

| Row | Click target |
| --- | --- |
| `{role} will sign` (viewer = the signer) | `/matters/:m/documents/:iepId#sign-as-{role}` — sign here |
| `{role} will sign` (viewer ≠ the signer) | `/matters/:m/documents/:iepId#signatures` — read-only "waiting on {role}" |
| `Signed by {role}` (done) | `/matters/:m/documents/:iepId#signatures` — signature record + posture |
| `Signatures — X of N collected` (parent row) | `/matters/:m/documents/:iepId#signatures` |

### 20e · Pure forecast / informational rows → not clickable

| Row | Behavior |
| --- | --- |
| `→ When all required roles signed` | not clickable; cursor default, no hover lift |
| `Your right to inspect this record` (family viewer) | links to `/matters/:m/disclosures` when that surface lands; static today |
| Annual-review / triennial-reeval countdowns (future) | clickable when they reach `due` or `overdue` (navigate to the scheduling action surface); not clickable when `approaching` or `recently_done` |

### The three rules underneath

1. **Row has an entity (Document or Event) → whole row is a Link to that entity's page.** Bigger click target than the existing CTA; accessible; predictable.
2. **Row has a pending action the viewer can fire → row navigates to the action's body-rendering surface.** MANDATORY blocks fire-from-the-chart; the chart can only show the affordance and the destination.
3. **Row is pure forecast or informational → not clickable.** Hover state doesn't lift; cursor stays default.

The CTA link in the right-aligned slot stays — it's the explicit "next thing to do" shortcut. The whole-row Link is the natural "open this thing" gesture. Both can coexist (CTA wins in the right slot; row-level link in the rest).

### Data shape addition

`TimelineNode` (in `@plugin/ui/primitives/StateTimeline.tsx`) gains one optional field:

```ts
interface TimelineNode {
  // ...existing fields,
  /** The entity / surface this row represents. When set, the entire
   *  row becomes a Link. Omit (or set null) for pure forecast /
   *  informational rows. */
  readonly href?: string;
}
```

`buildIepStateTree` populates `href` per the tables in §20a–§20d (using `iep.matterId` + `iep.id` + the relevant child doc id / meeting id / signature anchor); the `StateTimeline` primitive wraps the row content in a `<Link>` when `href` is set and renders a plain row otherwise.

`href` and `cta` are independent — a row can have both (entire row navigates to entity; CTA fires the next action). The primitive renders the CTA in the right-aligned slot when present; `href` controls the row wrapper.

## 21. Activity feed row click semantics

> **Promotion note.** Paired with §19 + §20. The activity feed is a separate primitive (the right-rail audit feed, not the state chart), but the click semantics share the same three rules and the same entity vocabulary. Lives here for now; promotes to a standalone `activity-feed-contract.md` when the feed surface is reused outside the matter shell (e.g., Avery's compliance dashboard).

Every activity row has three (sometimes four) candidate clickable entities — the same vocabulary as §20's state-chart rows, plus one new one (recipient):

1. **Actor** (always present) — `audit.actorPartyId` → `/people/:partyId`
2. **Document** (when `audit.documentId` is set — true for every event in plugin2 today) → `/matters/:m/documents/:documentId`
3. **Recipient** (when the action has a "to X" semantic — `sent`, `delivered`, `notified`) → `/people/:partyId`
4. **Whole row** → primary entity, which is the Document when present, else the Actor

### Mapping by audit event class

For every event class shipping or planned in the IEP-process scope:

| `audit.eventId` | Actor chip → | Recipient chip → | Document → | Whole-row click → |
| --- | --- | --- | --- | --- |
| `iep.created` | `/people/:actorPartyId` | — | `/matters/:m/documents/:iepDocId` | the IEP |
| `iep.notice_sent` | `/people/:actorPartyId` | recipient from `audit.meta.recipientPartyIds` (or `doc.profile.recipientPartyIds`) | `/matters/:m/documents/:iepDocId` | the IEP |
| `iep.convened` | `/people/:actorPartyId` | — | `/matters/:m/documents/:iepDocId` (or the meeting Event at `/matters/:m/meetings/:meetingId` when T6 ships) | the IEP / meeting |
| `iep.reached_consensus` | `/people/:actorPartyId` | — | `/matters/:m/documents/:iepDocId` | the IEP |
| `iep.signed` | `/people/:actorPartyId` (the signer) | — | `/matters/:m/documents/:iepDocId#signatures` | the IEP signatures section |
| `iep.finalized` | `/people/:actorPartyId` | — | `/matters/:m/documents/:iepDocId` | the IEP |
| `pwn.drafted` | `/people/:actorPartyId` | — | `/matters/:m/documents/:pwnDocId` | the PWN |
| `pwn.sent` | `/people/:actorPartyId` | recipient | `/matters/:m/documents/:pwnDocId` | the PWN |
| `pwn.acknowledged` | `/people/:actorPartyId` (the parent) | — | `/matters/:m/documents/:pwnDocId` | the PWN |
| `consent.drafted` | `/people/:actorPartyId` | — | `/matters/:m/documents/:consentDocId` | the consent |
| `consent.granted` / `consent.denied` / `consent.revoked` | `/people/:actorPartyId` (the parent) | — | `/matters/:m/documents/:consentDocId` | the consent |
| `procedural_safeguards.sent` | `/people/:actorPartyId` | recipient | `/matters/:m/documents/:safeguardsDocId` | the safeguards delivery |
| `meeting_notes.finalized` | `/people/:actorPartyId` | — | `/matters/:m/documents/:notesDocId` | the notes |
| `meeting_notice.sent` | `/people/:actorPartyId` | recipient | `/matters/:m/documents/:noticeDocId` | the notice |
| `administrative_data.finalized` | `/people/:actorPartyId` | — | `/matters/:m/documents/:adminDocId` | the admin data sheet |
| `message.received` / `message.sent` | `/people/:actorPartyId` | recipient(s) — message thread | `/matters/:m/documents/:messageDocId` | the message |
| `phone_log.recorded` | `/people/:actorPartyId` | other party on the call | `/matters/:m/documents/:phoneLogDocId` | the phone log |
| `modified_lesson.generated` | `/people/:actorPartyId` | the student the lesson is differentiated for | `/matters/:m/documents/:modifiedLessonDocId` | the modified lesson |
| `disclosure.recorded` (FERPA §99.32) | `/people/:accessorPartyId` | the student matter (link to `/matters/:m`) | the disclosed doc → `/matters/:m/documents/:disclosedDocId` | the disclosed doc |

### Three rules — same shape as §20

1. **Entity-backed → Link.** Actor / Document / Recipient become navigable chips. The whole row becomes a Link to the Document (the primary entity).
2. **Activity is historical → no CTAs.** The feed is read-only by construction; past events don't get "fire this action" affordances. (Compare with the state chart, which DOES surface CTAs on active rows.) The disambiguation: chart = present + future actions; feed = past events.
3. **Pure metadata → plain text.** `eventId` (e.g. `pwn.sent`), `at` timestamp, `pluginId` are not links. Could be promoted to filter chips later when an admin-shaped "filter the activity stream by event class" surface lands; for v0 they stay as metadata.

### Where each link target comes from

| Link | Data source today | Data source target |
| --- | --- | --- |
| Actor | `audit.actorPartyId` (already on the audit row) | same |
| Document | `audit.documentId` (already on the audit row) | same |
| Recipient | not on audit; embedded in the summary text | extend `audit.meta` with `recipientPartyIds: string[]` OR derive from `document.profile.recipientPartyIds` at render time. Lean: derive — keeps the audit shape narrow and the recipient stays in sync if `recipientPartyIds` is corrected on the source document. |
| Event id | `audit.eventId` (already there) | keep as plain metadata text for v0; promote to a filter chip when admin surface lands |
| Timestamp | `audit.at` | keep as plain text for v0; could anchor to `#audit-{recordId}` to make individual events shareable |

### Implementation paths

**(a) Minimal — whole-row Link.** The entire activity row becomes a Link to the Document. The actor name in the summary stays as text inside the linked region; recipients stay as text. Quick win, accessible, no audit-shape change.

**(b) Rich — chip-driven row.** Each row renders as structured chips: `[Actor chip] [verb] [Document chip] [→ Recipient chip]`. Each chip is independently navigable. Matches the legal-DMS reference set (iManage / NetDocs activity feeds use this pattern). Requires deriving recipients from `document.profile.recipientPartyIds` at render time. Bigger lift but turns the feed into the same primitive the state chart uses (entity chips, not prose).

Recommendation: ship **(a)** now (immediate accessibility + click-target win, no shape change); promote to **(b)** when the activity feed becomes load-bearing for a non-matter-shell surface — most likely Avery's compliance dashboard, which forces chip-driven filtering.

### Data shape addition (option a)

`ActivityItem` (in `plugins/matter-workspace/src/mockData.ts` today; lifts to `@plugin/ui` as `ActivityRow` when promoted) gains one optional helper field — the rest is computed at render time:

```ts
interface ActivityItem {
  // ...existing fields,
  /** Resolved href for the whole-row Link. When the audit row has a
   *  documentId, render as `/matters/{matterId}/documents/{documentId}`.
   *  When absent (rare; framework-level events without a document
   *  anchor), fall back to the actor's profile page. Computed at
   *  render time; no schema change. */
}
```

No schema change — the rendering helper derives `href` from `(matterId, documentId, actorPartyId)`. The activity-feed component wraps the row in `<Link href={href}>` when computed, plain row otherwise.

### Data shape addition (option b, future)

When promoting to chip-driven, two more fields per row (still derived, no schema change):

```ts
interface ActivityRowDerived {
  readonly href: string;                          // whole-row navigate target
  readonly actor: { partyId: string; href: string };
  readonly recipients?: ReadonlyArray<{ partyId: string; href: string }>;
  readonly document?: { documentId: string; title: string; href: string };
}
```

The render helper composes these from `(audit, document.profile.recipientPartyIds, directoryApi.getById)`. The activity-feed component renders chips + verb text.

## 22. Open questions worth pinning before T4 starts

1. **State-machine snapshot table — framework or plugin?** Lean framework. One `documentStateMachineSnapshots` table serves IEP + PWN + Consent + any future type. Per-plugin tables would re-introduce plugin/'s reinvention.

2. **Version pin — `documentId + version` tuple, or a separate `versionId`?** Lean tuple. Simpler, also future-proof for "show as of T" queries.

3. **Compound `in_meeting` parallel signing — pre-bake or compute at entry?** Lean compute at entry to `adjourned_recording`. Simpler static machine; signing-roles-per-IEP varies.

4. **PWN amendments — own state machine or version transitions on the same PWN?** Lean version transitions per the existing `pwnMachine`. Consistent with the substrate.

5. **`plugins/meeting` package — own thing, or folded into `plugins/iep`?** Lean separate. Meeting is reusable for other doc types (Eligibility, Reevaluation, MDR — all use meetings) if assessment scope ever opens back up.

6. **Communication FERPA flag — default true or default false?** Lean default true per the [document-inventory.md](./document-inventory.md) reading: when in doubt, treat as education record. Explicit opt-out via a typed `internal_only` flag for the rare genuinely-orthogonal note.

7. **How do amendments enter the workflow?** Two options:
   - **A**: amendment is a new IEP doc (new id), parents=[priorIepDocId]. Cleaner separation; each amendment has its own state machine instance.
   - **B**: amendment is a new version on the same IEP doc. Cleaner doc-graph; child docs pinned to "the IEP" naturally version with it.
   - Lean B; matches the version-pinning model elsewhere. A could be revisited if amendment workflows diverge substantially.

8. **Where does the matter-level "current IEP" projection live?** Probably in `@plugin/document` as a built-in `currentDocumentOfType(matterId, type)` Projection. Used by Pat's home page ("Mia's current IEP →"), Casey's queue, every persona-shell sidebar.

9. **What about IEPs across school years?** The student matter is multi-year. IEP-v1 (year 1, annual) → IEP-v2 (year 2, annual) → ... — but also amendments inside a year. Version numbers vs explicit "annual sequence" attribute? Lean: versions are sequential globally; an `annualSequence: 2026-2027` attribute on the version distinguishes annual reviews from amendments.

10. **Co-edit conflict resolution.** Two case managers editing the same IEP draft concurrently — operational-transform style, last-write-wins per section, or pessimistic section-lock? Lean section-lock for v1 (deterministic; matches Frontline's section-lock behavior the [competitor analysis](./competitor-gap-analysis.md) calls out — beat them by *also* providing a clear "section is locked by Casey since 10:42, click to request" affordance, not the dead-end Frontline ships).

## 23. What this design enables in one paragraph

A teacher at 8 PM opens `/matters/mia/documents/iep-current`, sees the IEP's body in Sam's classroom-actionable register, clicks "Open Modified Lesson →" in the right rail, lands on a Modified Lesson page whose `parents = [tomorrow's CommonLit lesson, IEP@v3]` and whose every modification cites the IEP field that drove it. A parent at the same moment opens her version of `/matters/mia/documents/iep-current` and sees the same IEP body in plain language, with a "Pending: 1 consent" prompt and a "Last seen: who and when" audit link satisfying her FERPA right. A case manager the next morning opens the IEP and sees the state chart, knows the next required action is Sign-with-Pat, and can fire it from the same surface that renders the body. The administrator's dashboard shows the IEP is at v3, annual review due in 47 days, all signatures collected. The state-mandated review step that the district just added is a state-plugin contribution; the federal plugin doesn't know it exists. **One Document. One page. One state machine. N extension surfaces. Five personas, each with a register that meets them where they are.**

That's the bar. Everything else in this doc is the recipe to hit it.
