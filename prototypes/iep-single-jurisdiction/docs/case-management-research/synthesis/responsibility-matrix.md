# Responsibility matrix — persona × obligation

**Purpose.** For each OBL-* in [obligations.md](../obligations.md), name who decides, who holds consent, who executes, and who must be informed — in the vocabulary Texas SpEd practice actually uses, not generic RACI. This matrix is the bridge between the legal floor and the persona-aware UI.

**Status.** Iterative. Filled in by batch (one batch per interaction family in [obligation-interaction-map.md](obligation-interaction-map.md)). Check the box when a family is fully populated and reviewed.

---

## Role taxonomy (Texas-grounded)

These four dimensions are derived from [obligations.md](../obligations.md), [definitions-glossary.md](definitions-glossary.md), and [ADR-0007 (parent role architecture)](../decisions/0007-parent-role-architecture.md). They are NOT RACI/DARO — they reflect how IDEA + 19 TAC §89 actually allocate authority.

| Dimension | Meaning | Texas-specific notes |
| --- | --- | --- |
| **Decision body** | Who has formal authority to decide. Almost always the ARD committee (consensus-based); occasionally the LEA acting alone (e.g. removal of a non-required participant), or the parent acting alone (e.g. consent revocation). | TEC §29.005 + 19 TAC §89.1050 — ARD operates by consensus, not vote. No-consensus triggers a 10-school-day recess (OBL-019). |
| **Required ARD members** | When the decision body is the ARD committee, which seats must be present (or excused-with-input per OBL-049) for the decision to be valid. | 34 CFR §300.321 + TEC §29.005(a): LEA representative, parent, gen-ed teacher (when applicable), special-ed teacher, person who can interpret eval results. Per OBL-035, signature = attendance, NOT agreement. |
| **Consent-holder** | Who must give legally binding consent to *trigger* an action. Distinct from membership: a parent who declines to attend can still consent in writing. | Parent, adult-student (age 18+), or surrogate parent — see ADR-0007. Consent is required for: initial eval, initial placement, reevaluation (default), records disclosure to outside parties. |
| **Executor(s)** | Who carries out the decision after it's made. The IEP names this explicitly per service line (OBL-023). | "Implementer" in 34 CFR §300.323(d). Texas adds a distribution obligation: BIPs go to every responsible teacher (OBL-028). |
| **Notice recipients** | Who must receive written notice (PWN, IEP copy, ARD invitation, audit log entry). The "must-be-informed" rail. | Parent always (with language access per OBL-016/021). Teachers receive IEP copies per OBL-044. Audit log per OBL-015 + OBL-055. |

**Decision body values:** `ARD committee` | `LEA` | `parent` | `student (post-18)` | `evaluator` | `N/A`

**Required-ARD-member keys** (when decision body = ARD committee): `lea_rep`, `parent`, `gen_ed_teacher`, `special_ed_teacher`, `evaluator` (someone who can interpret eval results), `student` (when transition or age 18+), `related_service_provider` (when their service is discussed).

**Product personas** (6, the ones the app authenticates): `case_manager`, `teacher`, `specialist`, `administrator`, `guardian`, `auditor`.

---

## Persona collapse — design (7) → product (6)

The design personas in [docs/design/personas/](../../design/personas/) are written at the role-on-the-team level. The product personas in `apps/web/` are written at the login-and-permissions level. They map like this:

| Product persona | Design persona(s) collapsed into it | Why |
| --- | --- | --- |
| `case_manager` | case-manager.md | 1:1. |
| `teacher` | gen-ed-teacher.md, special-ed-teacher.md | Same daily-use surfaces; the ARD-membership distinction (gen-ed vs special-ed required-role key) is preserved in the matrix, not in the persona. |
| `specialist` | evaluator.md, related-service-provider.md | Same daily-use surfaces (eval queues, service-minute logging). ARD-membership distinguishes `evaluator` (eligibility ARDs) vs `related_service_provider` (when their service is discussed). |
| `administrator` | administrator.md | 1:1. |
| `guardian` | family.md | Renamed. ADR-0007 generalizes: a `guardian` login may be biological parent, adoptive parent, surrogate, or self (adult student) — the legal-party-type lives on the edge, not the persona. |
| `auditor` | *(no design doc — derives from administrator's surveillance lens)* | Distinct authority: read-only, district-wide, immune to ARD/IEP gating. Needs its own design doc (Step 1 gap). |

Where this matrix says "case manager executes" it means the **product** persona. Where it says "required ARD members include special_ed_teacher" it means the **legal role** — which a product `teacher` user may or may not be assigned to for a given student.

---

## Batches (8 interaction families)

Source: [obligation-interaction-map.md](obligation-interaction-map.md). Check when complete + reviewed.

- [x] **Batch 1 — Family 1: Initial eval → eligibility → IEP development** (11 cards)
- [x] **Batch 2 — Family 2: ARD lifecycle (annual + amendment)** (8 cards)
- [x] **Batch 3 — Family 3: Notice + consent + records (parent-communication spine)** (3 cards + 2 research gaps flagged)
- [x] **Batch 4 — Family 4: Transition (age 14 → 16 → 17 → 18)** (5 cards)
- [x] **Batch 5 — Family 5: Discipline (with stay-put + BIP cross-cut)** (5 cards)
- [x] **Batch 6 — Family 6: Restraint event (Texas-specific)** (2 cards)
- [x] **Batch 7 — Family 7: §504 — parallel but distinct from IDEA** (4 cards)
- [x] **Batch 8 — Family 8: Records-access dual-constraint** (2 cards + operational note)

Cross-cluster constraints (BIP-in-IEP, PWN-on-consent-revocation, transition×transfer-of-rights, MDR≠annual-ARD, §504-only attendance, shared calendar) get one row each after Batch 8.

Unresolved-OBLs appendix (the ~9 ❌ from [enforcement-map.md](../enforcement-map.md)) goes at the end — same row shape, with a "MISSING SURFACE" flag.

---

## Batch 1 — Family 1: Initial evaluation → eligibility → IEP development

Eleven OBLs. Stress-tests the format because Family 1 spans every persona's role.

### OBL-048 — Consent for initial evaluation (§300.300(a))

- **Decision body**: parent (consent is the decision)
- **Required ARD members**: N/A (pre-ARD)
- **Consent-holder**: parent (or surrogate, per ADR-0007)
- **Executor**: case_manager (drafts + delivers the consent request); administrator (LEA, formally requests)
- **Notice recipients**: parent (the consent form itself, with PWN attached per OBL-014); auditor (FERPA disclosure log per OBL-015)
- **Texas notes**: Consent starts the 45-school-day FIE clock (OBL-001). If parent refuses, the LEA may pursue mediation/due process; absent that, no eval occurs and no Child Find liability — but the refusal must be PWN'd.

### OBL-001 — Initial FIE within 45 school days of parental consent (TEC §29.004)

- **Decision body**: LEA (procedural — the FIE is conducted, not voted on)
- **Required ARD members**: N/A (pre-ARD; eval is an LEA action)
- **Consent-holder**: parent (consent on OBL-048 triggers the clock)
- **Executor**: specialist (evaluator — conducts the multi-disciplinary eval); case_manager (deadline-tracks, coordinates assessors)
- **Notice recipients**: parent (eval report at completion); auditor (deadline-met / deadline-missed event)
- **Texas notes**: 45 **school** days, not calendar (TEC §29.004 + 19 TAC §89.1011(i)). Summer rollover applies (OBL-003). Absence extension allowed per §29.004(a)(1).

### OBL-003 — Summer rollover for post-FIE ARD meeting (TEC §29.004(a-1))

- **Decision body**: LEA (procedural)
- **Required ARD members**: N/A
- **Consent-holder**: N/A
- **Executor**: case_manager (computes the rollover date)
- **Notice recipients**: parent (the rolled deadline appears in the ARD invitation per OBL-007)
- **Texas notes**: Texas-specific. If FIE completes ≤45 calendar days before last instructional day of school year, post-FIE ARD deadline rolls to "no later than 15th school day of following year." Deadline calculator (ADR-0002) handles this.

### OBL-002 — ARD committee meeting within 30 calendar days of FIE completion (§300.323(c))

- **Decision body**: ARD committee
- **Required ARD members**: `lea_rep`, `parent`, `gen_ed_teacher` (if applicable), `special_ed_teacher`, `evaluator` (someone who can interpret eval results — federally required at this ARD)
- **Consent-holder**: N/A for the meeting itself; parent consent for *initial services* (per Family 1 tree, §300.300(b)) is gated AT the ARD.
- **Executor**: case_manager (schedules + convenes); administrator (LEA rep typically chairs)
- **Notice recipients**: parent (5-school-day ARD notice per OBL-007); required ARD members (invitation); auditor (meeting-held event)
- **Texas notes**: 30 *calendar* days from FIE completion, NOT school days (contrast with OBL-001). The federal floor; Texas doesn't extend it.

### OBL-010 — ARD committee composition (§300.321, TEC §29.005(a))

- **Decision body**: N/A (this OBL defines membership, not a decision)
- **Required ARD members**: This OBL *is* the definition. Required: `lea_rep`, `parent`, `gen_ed_teacher` (if child is or may be in regular ed), `special_ed_teacher`, `evaluator` (someone who can interpret eval results — only required at meetings where eval is discussed). Discretionary: `related_service_provider`, `student` (when appropriate; mandatory if transition discussed), advocate, others at parent or LEA discretion.
- **Consent-holder**: N/A
- **Executor**: case_manager (assembles roster + checks coverage via `listParticipantCandidates`)
- **Notice recipients**: parent (per OBL-007); all required members (ARD invitation)
- **Texas notes**: Quorum gate (`quorumGate` in `packages/domain/src/machines/ard/machine.ts`) accepts excused-with-input per OBL-049. A member who's required-and-absent without excusal blocks convening.

### OBL-049 — Excusal procedure for required ARD members (§300.321(e))

- **Decision body**: parent + LEA jointly (written excusal agreement)
- **Required ARD members**: N/A (this OBL is *about* a member being absent)
- **Consent-holder**: parent (must consent in writing to the excusal); LEA (also signs)
- **Executor**: case_manager (drafts excusal form, collects signatures, attaches written input)
- **Notice recipients**: parent (the excusal form itself); other ARD members (informed who's excused); auditor (excusal event)
- **Texas notes**: Two conditions — (1) parent + LEA agree in writing AND the excused member submits written input prior, OR (2) the member's area is not being modified/discussed. Both branches accepted by `quorumGate`.

### OBL-011 — IEP content: measurable annual goals with 4 components (§300.320, §29.005, 19 TAC §89.1055)

- **Decision body**: ARD committee
- **Required ARD members**: `lea_rep`, `parent`, `gen_ed_teacher` (if applicable), `special_ed_teacher`
- **Consent-holder**: parent (consent to initial placement bundles consent to the IEP it contains; subsequent IEPs do not require new consent unless they meet OBL-024 interim-revision triggers)
- **Executor**: case_manager (drafts the IEP); special_ed_teacher (validates instructional design); related_service_provider (validates service-specific goals)
- **Notice recipients**: parent (signed copy per OBL-021, in Spanish if Spanish-speaking home); each teacher responsible for executing per OBL-044; auditor (IEP version event)
- **Texas notes**: Four components per goal: behavior described, condition, criterion, present-level baseline. `goalValidator` in `packages/domain/src/machines/ard/goal-validator.ts` enforces this at finalization-gate.

### OBL-045 — Special factors consideration (§300.324(a)(2))

- **Decision body**: ARD committee
- **Required ARD members**: All members per OBL-010 (consideration is collective)
- **Consent-holder**: N/A (consideration is internal to ARD; consent attaches to the resulting IEP)
- **Executor**: case_manager (drives the 6-factor checklist: behavior, LEP, blind/VI, deaf/hoH, communication, AT)
- **Notice recipients**: parent (the IEP records the consideration); auditor
- **Texas notes**: `recordingGate` in `machine.ts` blocks the in_meeting → recording transition until all 6 factors have a recorded consideration. Autism supplement (OBL-025, 11 strategies) and VI supplement (OBL-026, four evals + braille presumption) are deeper requirements that interlock here.

### OBL-014 — Prior Written Notice for proposed or refused changes (§300.503)

- **Decision body**: LEA (PWN is the LEA's notice of its own action)
- **Required ARD members**: N/A (PWN is post-ARD if action stems from ARD, but PWN is LEA's responsibility regardless)
- **Consent-holder**: N/A (PWN *informs* — it doesn't request consent; consent is a separate instrument)
- **Executor**: case_manager (drafts using the 7-field template); administrator (LEA rep signs)
- **Notice recipients**: parent (the PWN itself, "reasonable time before"; Texas: 5 school days for ARD per OBL-007); auditor
- **Texas notes**: 7 fields under §300.503(b) — action description, rationale, evaluation basis, procedural safeguards statement, parent assistance sources, options considered, other relevant factors. `pwnDraftedMutation` + validator in `packages/services` enforce all 7. OBL-016/021 layer language access on top.

### OBL-008 — Implementation of agreed changes as soon as possible (§300.323(c)(2))

- **Decision body**: LEA (implementation is the LEA's operational obligation, not an ARD decision)
- **Required ARD members**: N/A
- **Consent-holder**: parent (consent to initial placement; subsequent changes generally don't require new consent — see OBL-024 for triggers)
- **Executor**: every persona named in a service line — `teacher` (instruction + accommodations), `specialist` (related services), `case_manager` (coordination)
- **Notice recipients**: each executor (per OBL-044 distribution); parent (status visible on parent portal); auditor (service-minute logs)
- **Texas notes**: "As soon as possible" — no fixed number of days, but Texas guidance treats the post-ARD effective date as the floor and audit-trails any delay. Service-minute logging is the day-to-day evidence.

### OBL-044 — Distribution of IEP to each implementer (§300.323(d))

- **Decision body**: LEA (procedural)
- **Required ARD members**: N/A
- **Consent-holder**: N/A
- **Executor**: case_manager (distributes; tracks acknowledgement)
- **Notice recipients**: every `teacher` and `specialist` named in a service line; the `administrator` of each campus; auditor (distribution event)
- **Texas notes**: 19 TAC §89.1075 extends this to BIPs (OBL-028) — BIP distribution is to each teacher *responsible for educating the student*, which is broader than the IEP-implementer list when behavior crosses settings.

---

## Batch 2 — Family 2: ARD lifecycle (annual + amendment)

Eight new cards. Already covered in Batch 1: OBL-010 (composition), OBL-049 (excusal), OBL-045 (special factors), OBL-014 (PWN). Manifestation determination (OBL-057/058, planned but not yet in obligations.md) is deferred to Batch 5 with the discipline trigger.

### OBL-004 — Annual ARD at least every 365 days (§300.324(b)(1), TEC §29.005)

- **Decision body**: ARD committee
- **Required ARD members**: `lea_rep`, `parent`, `gen_ed_teacher` (if applicable), `special_ed_teacher`; `evaluator` only if eval results are being discussed (not standard at annual)
- **Consent-holder**: N/A (annual review of an existing IEP does not require new consent; OBL-024 triggers may require consent for specific changes)
- **Executor**: case_manager (schedules + assembles roster + drafts updated IEP); administrator (LEA rep at meeting)
- **Notice recipients**: parent (per OBL-007); required members; auditor (annual-ARD-held event)
- **Texas notes**: 365 *calendar* days, not school days (contrast with OBL-001/007). Hard ceiling — even one day past 365 is a compliance failure. Texas TEC adds the day-365 floor to the federal `at least annually` language. Deadline calculator (ADR-0002) flags T-30 / T-7 warnings.

### OBL-007 — Five-school-day ARD written notice to parent (19 TAC §89.1045)

- **Decision body**: LEA (procedural)
- **Required ARD members**: N/A (this OBL is the precondition for *convening* the ARD)
- **Consent-holder**: N/A (notice is one-way; OBL-007 doesn't request consent)
- **Executor**: case_manager (drafts the invitation, attaches PWN per OBL-014, delivers in parent language per OBL-016)
- **Notice recipients**: parent (the invitation itself, 5 school days before the meeting); auditor (delivery event)
- **Texas notes**: 5 *school* days, not calendar. Parent may waive in writing for a shorter window — the waiver is its own audit event. Notice content: date, time, location, purpose, who will attend, parent rights including right to bring others. `notice_pending → awaiting_meeting` transition in the ARD machine gates on this.

### OBL-019 — 10-school-day ARD recess on parent disagreement (19 TAC §89.1050)

- **Decision body**: ARD committee (the recess is the committee's response to no-consensus, not a unilateral parent or LEA action)
- **Required ARD members**: All members per OBL-010 (the same body that failed to reach consensus reconvenes)
- **Consent-holder**: parent (the recess is triggered by parent disagreement; parent may waive)
- **Executor**: case_manager (schedules the reconvened meeting, captures statement of disagreement)
- **Notice recipients**: parent (reconvene notice — still 5-school-day rule under OBL-007 unless waived); all required members; auditor (recess event)
- **Texas notes**: Texas-specific. 10 school days, not calendar. Carve-out: recess is NOT available when the disagreement involves an *active physical danger to others* OR an *expellable offense*. `recessAllowed` guard in ard machine encodes both carve-outs. Recess is mandatory if requested by parent (within the carve-outs); the committee cannot deny it.

### OBL-020 — IEP amendment without an ARD meeting — scope and exclusions (§300.324(a)(4), 19 TAC §89.1050(d))

- **Decision body**: parent + LEA jointly (no meeting; written agreement)
- **Required ARD members**: N/A (amendment without meeting is the exception to ARD-convening)
- **Consent-holder**: parent (written agreement to the amendment is itself the consent)
- **Executor**: case_manager (drafts amendment doc, validates scope, captures both signatures)
- **Notice recipients**: parent (executed amendment); each implementer (per OBL-044); each ARD member (informed of the change per §300.324(a)(4)(B)); auditor (amendment event)
- **Texas notes**: 19 TAC §89.1050(d) excludes from amendment-without-meeting: eligibility, placement, manifestation determination, annual ARD. `amendmentInScope` guard enforces the exclusion list. Amendments in red-zone (excluded scope) require a full ARD even if parent and LEA agree.

### OBL-024 — Interim IEP revision triggers (§300.324(b))

- **Decision body**: varies by trigger. Annual review trigger → ARD committee. Lack-of-progress trigger → ARD committee. Reeval result trigger → ARD committee. Parent-information trigger → ARD committee. Anticipated-needs trigger → ARD committee. (All interim revisions go through ARD; OBL-020 is the only no-meeting path and only for green-zone fields.)
- **Required ARD members**: Per OBL-010 (full composition)
- **Consent-holder**: parent (for the resulting changes, per OBL-024 the scope)
- **Executor**: case_manager (detects the trigger, schedules the ARD, drafts proposed changes)
- **Notice recipients**: parent (5-school-day per OBL-007); required members; auditor
- **Texas notes**: Triggers per §300.324(b)(1)(ii): lack of expected progress, results of reevaluation, parent-provided information, child's anticipated needs, "other matters." Each trigger should be a first-class event in the state machine; today most are detected manually by the case manager.

### OBL-035 — Meeting-participant signature is attendance, not agreement (TEC §29.005(b))

- **Decision body**: N/A (this OBL is a semantic constraint on the signature affordance)
- **Required ARD members**: All who attend sign; the signature column does NOT imply agreement
- **Consent-holder**: N/A (signature ≠ consent)
- **Executor**: case_manager (captures signatures + agree/disagree state separately per OBL-037)
- **Notice recipients**: parent (signed IEP copy per OBL-021); auditor
- **Texas notes**: Per [definitions-glossary.md L174](definitions-glossary.md#L174). UI must visually separate the signature affordance from the agreement affordance — they are different events with different legal weight. A signature acknowledges attendance; the parent's agree/disagree appears separately (OBL-037).

### OBL-037 — ARD record content: per-attendee signature + agree/disagree (19 TAC §89.1055(q), TEC §29.005(b))

- **Decision body**: ARD committee (the record itself is collective)
- **Required ARD members**: All attendees record name, position, signature, and an explicit agreed/disagreed indication. The agree/disagree column is required for: parent, adult student (if applicable), administrator (LEA rep).
- **Consent-holder**: parent (parent's agree/disagree is a load-bearing field; "disagreed" plus a written statement under §XV of the Model Form is the precursor to OBL-019 recess)
- **Executor**: case_manager (captures all four fields per attendee at the meeting); administrator (LEA rep signs in role)
- **Notice recipients**: parent (signed copy per OBL-021); auditor (ARD record event)
- **Texas notes**: Two distinct fields per attendee — signature (OBL-035, attendance) and agree/disagree (OBL-037, position). UI must surface them as separate inputs. The agree/disagree column is what drives downstream branches: parent-disagrees → OBL-019 recess offer; LEA-rep-disagrees-with-committee-consensus is rare but documented.

### OBL-038 — ARD reaches decision by agreement; majority vote prohibited (TEC §29.005(b))

- **Decision body**: ARD committee (by consensus)
- **Required ARD members**: All required per OBL-010 (the consensus body is the full committee)
- **Consent-holder**: N/A (consensus is the decision mechanism, not a consent event)
- **Executor**: administrator (LEA rep facilitates consensus); case_manager (records the consensus or its absence)
- **Notice recipients**: All ARD members (the alternate method, if invoked, is communicated); parent; auditor
- **Texas notes**: **UI constraint**. No voting affordance, anywhere. The Texas alternate method when consensus fails is the 10-school-day recess (OBL-019). Voting buttons, tally counts, or majority-rule UI patterns are non-compliant and must be absent from every ARD surface.

---

## Batch 3 — Family 3: Notice + consent + records access (parent-communication spine)

Three new cards (OBL-015 disclosure audit, OBL-016 LEP access, OBL-021 Spanish IEP copy). Already covered in Batch 1/2: OBL-014 (PWN), OBL-048 (consent for initial eval), OBL-007 (5-school-day notice). Records-access deadlines (referenced in family-map as "OBL-047" IDEA and "OBL-055" FERPA) are **not yet in the canonical register** in [obligations.md](../obligations.md) — flagged below as research gaps; cards will be written when extracted.

### OBL-015 — Audit trail of disclosure events under FERPA (34 CFR §99.32)

- **Decision body**: LEA (procedural — the audit row is automatic on the disclosing action; no committee decision)
- **Required ARD members**: N/A
- **Consent-holder**: depends on the disclosure. Parent consent required for disclosures to outside parties beyond the §99.31 carve-outs (school officials with legitimate educational interest, other schools, etc.). Audit is the artifact, not the consent.
- **Executor**: every persona that discloses — automatic via the `audit_logs` table; the disclosing action's mutation commits the audit row in the same transaction. case_manager, specialist, administrator, auditor each have read/disclose paths that emit audit rows.
- **Notice recipients**: parent (on records-access request, the disclosure log is itself a disclosable record); auditor (the audit log is the auditor's primary surface)
- **Texas notes**: Existing `audit_logs` table is the architectural shape. Every consequential disclosure event commits an audit row in the same transaction — the "two tapes" pattern (state-mutating tape + audit tape). §99.32(b) requires party, date, and purpose at minimum; the schema must enforce this on writes.

### OBL-016 — LEP parent language access (34 CFR §300.503(c), §300.322(e), Title VI)

- **Decision body**: LEA (procedural — language-access routing is operational, not an ARD decision)
- **Required ARD members**: N/A directly. At the ARD itself, the LEA must provide an interpreter if needed for parent participation — that's an ARD operational requirement that this OBL gates.
- **Consent-holder**: N/A (notice obligation, not consent)
- **Executor**: case_manager (detects LEP status, routes translation, books interpreter); administrator (LEA responsibility to fund); specialist (translation of eval reports)
- **Notice recipients**: parent (every required notice in their native language; verbatim text where statute requires verbatim, gist where guidance allows gist); auditor (translation-served event so we can prove compliance)
- **Texas notes**: Interacts with OBL-014 (PWN) and OBL-007 (ARD notice) — every notice surface must language-route. Texas refines for IEP-copy delivery via OBL-021 (Spanish is mandatory; other languages are good-faith). Title VI extends this beyond IDEA — applies to any LEA receiving federal funds.

### OBL-021 — Parent copy of IEP, translation rules (TEC §29.005(d), 19 TAC §89.1050)

- **Decision body**: LEA (procedural)
- **Required ARD members**: N/A (delivery happens after the ARD)
- **Consent-holder**: N/A
- **Executor**: case_manager (delivers the IEP copy in the appropriate language)
- **Notice recipients**: parent (the IEP copy itself, in the appropriate language); auditor (delivery event)
- **Texas notes**: **Spanish is mandatory** if the home language is Spanish — verbatim translation, not gist. For other languages, Texas requires good-faith effort (which is weaker than the strict §300.503(c) federal floor on PWN-language). Architecture: the parent record carries a `homeLanguage` field; the IEP-delivery surface routes by it. If Spanish, route to translation queue; if other, surface a "good-faith effort logged" affordance.

### Research gaps (Batch 3)

- **Records-access deadline (IDEA, §300.613)**: referenced in [obligation-interaction-map.md](obligation-interaction-map.md) as "OBL-047" but no tuple in obligations.md. The federal rule: parent has the right to inspect records before any meeting OR within 45 days of the request, whichever is sooner. **Action**: extract to canonical register; assign next available OBL-### in obligations.md.
- **Records-access deadline (FERPA, §99.10)**: referenced as "OBL-055" but no tuple in obligations.md. Federal rule: 45 days from request. For IDEA-eligible students, §300.613 controls (stricter — "before any meeting" can be sooner). **Action**: extract; clarify which controls in the operational implementation.

These two gaps are **research items**, not implementation gaps — the register needs extraction before the matrix can carry their cards.

---

## Batch 4 — Family 4: Transition (age 14 Texas → 16 federal → 17 transfer-of-rights → 18 transfer)

Five new cards. Transition is unusual in that Texas exceeds the federal floor — Texas mandates transition consideration at 14 where federal sets the floor at 16. The matrix preserves the distinction because the data model has to.

### OBL-013 — Postsecondary transition goals at age 14+ (TEC §29.0111, 19 TAC §89.1056)

- **Decision body**: ARD committee
- **Required ARD members**: Per OBL-010, plus `student` (per §300.321(b) when transition is discussed, the student must be invited; if the student doesn't attend, the LEA must take other steps to ensure their preferences are considered) and `transition-services-agency` rep (when likely to provide post-school services — federally required if the agency has been identified and the parent or adult student consents to their invitation)
- **Consent-holder**: parent (or adult student post-18). Parent consent specifically required for inviting a transition-services agency (§300.321(b)(3)).
- **Executor**: case_manager (drafts transition section + invites student + invites agency rep); specialist (administers age-appropriate transition assessments that inform the goals)
- **Notice recipients**: parent (signed IEP with transition section); student (invitation to ARD); agency rep (invitation if consented); auditor
- **Texas notes**: Texas-specific. Federal floor is age 16; Texas TEC §29.0111 + 19 TAC §89.1056 set the floor at 14. SPP/APR Indicator 13 monitors districts on this — non-compliance shows up in TEA monitoring findings. Architecture distinguishes "annual IEP goals" (which expire) from "measurable postsecondary goals" (which persist until anticipated exit). Companion: OBL-030 (10-issue consideration block) and OBL-031 (federal 4-domain block) — both live in Section XVII of the Model Form but are independently triggered entities.

### OBL-018 — Transfer-of-rights notice no later than one year before age of majority (19 TAC §89.1049, 34 CFR §300.320(c), Tex. Estates Code Ch. 1357)

- **Decision body**: ARD committee (the notice is recorded in the IEP — therefore an ARD decision)
- **Required ARD members**: Per OBL-010, plus `student` (the notice is *to* the student; their attendance is the point)
- **Consent-holder**: N/A (notice obligation; no consent triggered)
- **Executor**: case_manager (drafts the IEP statement; provides the guardianship + supported-decision-making information packet); administrator (LEA accountability for the notice)
- **Notice recipients**: student (the transfer-of-rights notice itself, plus the SDM/guardianship-alternatives information); parent (also receives, until transfer at 18); auditor (notice-given event)
- **Texas notes**: 19 TAC §89.1049(a) requires the IEP to *include a statement* that the student has been informed AND that the student has been given information about guardianship, alternatives (including **supported-decision-making agreements under Tex. Estates Code Ch. 1357** — Texas-specific, named in statute). §89.1049(c) requires a separate written notice of the actual transfer at the 18th birthday. Edge case: summer birthdays — "one year before" measurement. ADR-0007 covers the post-18 persona shift: adult-student gains the parent-persona access, biological parent still receives notices per §300.520.

### OBL-030 — State transition consideration — 10 issues by age 14 (TEC §29.011, 19 TAC §89.1055(h)-(i))

- **Decision body**: ARD committee
- **Required ARD members**: Per OBL-010, plus `student` (transition triggers student-invitation rule). Optionally `district_transition_designee` (per OBL-039) when the LEA designation is operational.
- **Consent-holder**: parent (for inviting any agency rep per §300.321(b)(3))
- **Executor**: case_manager (drives the 10-issue checklist; consideration is collective but documentation is the case manager's)
- **Notice recipients**: parent (signed IEP with Section XVII consideration recorded); student; auditor
- **Texas notes**: Texas-specific (age 14 trigger, exceeding federal 16 floor). The 10 issues are explicit (student involvement, parent involvement if <18, post-18 SDM-or-invitation, postsecondary ed options, functional vocational eval, employment goals, age-appropriate environments if ≥18, independent living goals, agency-referral circumstances incl. Social Security §1915(c) waiver, supplementary aids for self-determination). **"Consider, and if appropriate, address"** — the consideration record is mandatory for all 10; inclusion in the IEP is conditional. Same shape as the autism supplement's 11-strategy block (OBL-025). UI: 10 narrative fields with "considered / addressed / not-applicable-because" tri-state.

### OBL-031 — Federal postsecondary goals by domain at age 16 (34 CFR §300.320(b))

- **Decision body**: ARD committee
- **Required ARD members**: Per OBL-010, plus `student` (federally required when transition is discussed) and `transition-services-agency` rep when applicable + consented
- **Consent-holder**: parent (or adult student post-18); parent consent required to invite agency rep
- **Executor**: case_manager (drafts the 4-domain block); specialist (administers age-appropriate transition assessments — required basis for the goals)
- **Notice recipients**: parent (signed IEP); student; agency rep (if consented); auditor
- **Texas notes**: Federal floor — applies at the first IEP in effect when student turns 16. Four typed sub-domains: **Training**, **Education**, **Employment**, **Independent Living Skills (where appropriate)**. Each domain needs (a) a measurable postsecondary goal AND (b) the transition services needed to assist. **Courses of study** is a separate field — a 4-to-6-year plan that persists across annual IEPs (per TEA Guidance p. 26). Architecture: transition entity with typed subfields, NOT a single narrative; `independentLivingApplicable: bool` marker per the form's "where appropriate" qualifier.

### OBL-039 — District transition designee (TEC §29.011(b))

- **Decision body**: LEA (administrative designation)
- **Required ARD members**: N/A (this OBL is structural — the district names a person)
- **Consent-holder**: N/A
- **Executor**: administrator (LEA makes the designation; the designee is a real role with statutory function — coordinates with HHSC, TWC, DSHS, DFPS)
- **Notice recipients**: TEA (district reporting); auditor (designation record)
- **Texas notes**: Texas-specific. Continuous obligation — the district names at least one employee responsible for transition and employment services coordination. In small districts, the designee may *be* the case manager. In larger districts, the designee is distinct. **Architecture implication**: persona/role enumeration should include `district_transition_designee` as a role distinct from case_manager — they may co-exist on one user. ADR-0007's `partyType` enum lives on the legal-party-of-student edge; this is a different edge type (`IS_DISTRICT_DESIGNEE_FOR`?), district-scoped, not student-scoped.

---

## Batch 4 — Family 4: Transition (placeholder)

OBLs in scope: OBL-030 (state transition consideration — 10 issues by age 14), OBL-031 (federal postsecondary goals by domain at age 16), OBL-013 (postsecondary transition goals at 14+), OBL-018 (transfer-of-rights notice by age 17), OBL-029 (alternate-assessment justification).

*To fill in Batch 4.*

## Batch 5 — Family 5: Discipline (with stay-put and cross-cuts to BIP)

Five new cards. The discipline state machine is xstate-shaped, distinct from but interlocking with the ARD lifecycle — manifestation determination is an ARD-subtype, FBA/BIP are IEP-embedded artifacts. OBL-057 through OBL-061 are in [enforcement-map.md](../enforcement-map.md) cluster 3 but not yet in the canonical [obligations.md](../obligations.md) tuple register — cards below are drawn from federal/Texas primary law; extraction to the register is a research gap.

### OBL-057 — 10-school-day cumulative removal threshold (34 CFR §300.530(b),(d))

- **Decision body**: LEA (the threshold-tracking is operational; crossing the threshold triggers a §300.530(d) services determination by school personnel in consultation with the special-ed teacher)
- **Required ARD members**: N/A at threshold-cross; ARD becomes required when threshold-cross is a *change of placement* (manifestation triggered — see OBL-058)
- **Consent-holder**: N/A (this is a tracking obligation; consent attaches to the IEP not to the count)
- **Executor**: administrator (campus admin tracks cumulative days, escalates to district SpEd lead at threshold); case_manager (alerted at T-2 to prepare for possible MDR)
- **Notice recipients**: parent (PWN if change-of-placement triggered per OBL-014); special_ed_teacher (consulted on services determination per §300.530(d)); auditor (threshold-crossed event)
- **Texas notes**: Cumulative count is **per student per school year**. Pattern-detection (smaller removals adding up to a pattern-of-removal): §300.536 — case-by-case determination considering length of each removal, total time removed, proximity. Texas TEC §37.0021 layers in restraint/time-out tracking on top. Architecture: `disciplineIncidents` table with `cumulativeDaysAtEvent` denormalized for query speed. The 10-day threshold is the **trigger** for the manifestation-determination state machine (OBL-058), not the punishment-floor.

### OBL-058 — Manifestation determination, 10 school days (34 CFR §300.530(e))

- **Decision body**: ARD committee (subtype: manifestation-determination ARD). The relevant members of the ARD committee make the determination, including the parent.
- **Required ARD members**: Per OBL-010, with one substantive distinction — §300.530(e)(1) requires "the LEA, the parent, and relevant members of the child's IEP team (as determined by the parent and the LEA)." Practically: `lea_rep`, `parent`, `special_ed_teacher`, plus anyone with direct knowledge of the behavior or the disability.
- **Consent-holder**: N/A for the determination itself; if the outcome is YES-manifestation AND a BIP is needed/modified, the resulting IEP changes attach via OBL-014 (PWN) and OBL-024 (interim revision triggers)
- **Executor**: case_manager (assembles roster, prepares the §300.530(e)(1) two-question worksheet — was the behavior caused by/directly-substantially-related to the disability, AND was it a direct result of LEA failure to implement the IEP); administrator (signs the determination)
- **Notice recipients**: parent (signed determination + PWN if placement change); auditor (manifestation-signed event); each implementer (if BIP is required or modified per §300.530(f))
- **Texas notes**: **10 school days** from the date of the change-of-placement decision — hard deadline. Outcome branches: **YES** (behavior was a manifestation) → conduct FBA + implement/review BIP (OBL-028) + return student to placement absent agreement. **NO** → disciplinary action proceeds; services continue per §300.530(d) so the student continues to receive a FAPE. The "two-question worksheet" should be a structured form, not free text — both questions need independent answers + rationales. Sign-record API exists in legacy apps; apps/web/ shipped at `/admin/discipline/manifestations/[id]/sign`.

### OBL-059 — 45-school-day IAES for special circumstances (34 CFR §300.530(g))

- **Decision body**: LEA (unilateral; special circumstances under §300.530(g) authorize the LEA to remove without ARD/parent consent, up to 45 school days)
- **Required ARD members**: N/A at the unilateral removal. ARD becomes required to **determine the IAES** itself (where the student is placed during the 45 days — §300.531).
- **Consent-holder**: N/A (unilateral by design — that's the point of the carve-out)
- **Executor**: administrator (LEA invokes the special circumstance); case_manager (sets up the IAES services in coordination with the ARD)
- **Notice recipients**: parent (PWN per OBL-014 — the special-circumstance removal is a placement change); auditor; each IAES service provider
- **Texas notes**: Three special-circumstance triggers: **weapon**, **drugs**, **serious bodily injury**. Each is statute-defined and narrow. 45 school days is the *maximum*; the LEA may not need the full window. **No manifestation determination is required for the placement**, but the MDR is still required if the LEA wants to extend beyond 45 school days as a regular disciplinary action. Critical interlock with stay-put (OBL-060): if the parent appeals the IAES placement, **stay-put is in the IAES**, not the prior placement — this is the §300.533 stay-put exception during discipline.

### OBL-060 — Stay-put during discipline appeals (34 CFR §300.518, §300.533)

- **Decision body**: LEA (procedural — stay-put is automatic on filing of a due-process complaint)
- **Required ARD members**: N/A
- **Consent-holder**: N/A
- **Executor**: administrator (preserves placement); case_manager (continues services in stay-put placement)
- **Notice recipients**: parent (acknowledged in the due-process complaint response); auditor (stay-put-active event)
- **Texas notes**: §300.518 (general stay-put) and §300.533 (discipline-specific stay-put) interact. General stay-put: prior placement is preserved during the hearing. Discipline-specific exception (§300.533): if the student is in an IAES (OBL-059) at the time of the appeal, stay-put is the **IAES**, not the prior placement. Architecture: stay-put pill on IAES rows; appeal-filed-at preserved through close-out so audit can reconstruct.

### OBL-028 — BIP distribution and post-manifestation FBA/BIP review (19 TAC §89.1075(d), 34 CFR §300.530(f))

(Also a cross-cut for Batch 2 — listed here because the manifestation pathway makes BIP a discipline-triggered obligation.)

- **Decision body**: ARD committee (BIP inclusion and modification is an ARD decision per the special-factors consideration OBL-045)
- **Required ARD members**: Per OBL-010, plus optionally a behavior specialist; if BIP is *modified* after manifestation YES, the manifestation ARD is the venue.
- **Consent-holder**: parent (the BIP is part of the IEP — consent attaches at IEP level)
- **Executor**: case_manager (drafts BIP, attaches to IEP); specialist (behavior specialist authors the FBA + BIP technical content); every `teacher` responsible for educating the student (receives, acknowledges, implements)
- **Notice recipients**: every teacher responsible for educating the student (Texas extends this beyond IEP-implementer to all educating-teachers); parent (signed BIP); auditor (BIP-distributed event)
- **Texas notes**: 19 TAC §89.1075(d) — distribution to every educating teacher, with required content: "informed of the teacher's specific responsibilities related to implementation of the IEP, such as goals and objectives, and of needed accommodations, modifications, and supports for the student." Distribution is its own audit event. **Post-manifestation FBA/BIP**: per §300.530(f), if the determination is YES-manifestation and there was no prior FBA, the LEA must conduct an FBA and implement a BIP. If there was a prior BIP, the LEA must review and modify it. The BIP-as-document gap is `⚠ partial` in [enforcement-map.md](../enforcement-map.md) — substrate exists, composer surface doesn't. Lift candidate: prototype `/log/behavior` + `/fba` bundle.

---

## Batch 6 — Family 6: Restraint event (Texas-specific)

Two new cards. The restraint surface is Texas-specific structured-event work with same-day-notification deadline + standardized TEA reporting fields. Cross-cuts to OBL-036 (video surveillance request right).

### OBL-061 — Restraint event documentation + parent notice (19 TAC §89.1053(e), TEC §37.0021)

- **Decision body**: LEA (procedural — the restraint happened; documentation is required, not discretionary)
- **Required ARD members**: N/A at the event; if restraint becomes pattern-of-use or triggers BIP review, the ARD reconvenes (OBL-028 path)
- **Consent-holder**: N/A (restraint is an emergency intervention; no consent path)
- **Executor**: administrator (LEA-level documentation owner); the staff member who performed the restraint (writes the incident narrative); case_manager (loops in if the student is on a BIP — does the restraint suggest BIP failure?)
- **Notice recipients**: parent (**same-day notification** — hard deadline, not "as soon as reasonably possible"); TEA (incident report in TEA-prescribed format, subject to monitoring); auditor (restraint-documented event)
- **Texas notes**: Texas-specific obligation; no federal parallel of equivalent specificity. Same-day parent notification is the load-bearing field — measurement is calendar-day not school-day, and "same-day" means by the end of the day the restraint occurred. TEA monitoring uses these reports as a leading indicator of LEA practice problems. Documentation acknowledgment exists in legacy app (`/api/discipline/[id]/restraint-ack`); apps/web/ doesn't yet ship the restraint surface. Companion: **time-out** under 19 TAC §89.1053(c) has similar but distinct documentation rules (not modeled here as a separate OBL since the obligations.md register hasn't extracted it).

### OBL-036 — Video surveillance of self-contained SPED settings (TEC §29.022)

(Cross-cut from Batch 5/6: if a camera was installed under §29.022 by an authorized request, the restraint event in that classroom is on the recording — which may be reviewed by TEA or law enforcement.)

- **Decision body**: parent (or other authorized requester) initiates; LEA installs and operates (no committee decision)
- **Required ARD members**: N/A
- **Consent-holder**: the *requester* under §29.022(a-1) — parent of SPED student, board of trustees, governing body, principal, assistant principal, or eligible staff member. Any one of them can trigger installation.
- **Executor**: administrator (LEA / open-enrollment charter); facilities staff (install + maintain)
- **Notice recipients**: parent of every student in the recorded classroom (notice that the room is recorded); auditor (request log + access log are themselves audit artifacts)
- **Texas notes**: **Verified-against-primary** (TEC §29.022 retrieved 2026-05-11). Continuous obligation once installed. **Retention floor: 3 months** from recording date, extended if an incident is documented in the recording. Bathrooms / changing areas excluded by statute. Camera covers all classroom areas including time-out rooms. **Confidentiality + access control** are statutory — the request log and access log are themselves restricted. Architecture: the request right is a v1 case-management scope candidate; the actual camera operation is out-of-scope (district facilities). [LIFT-INVENTORY.md](../../../prototypes/iep-app-shells/LIFT-INVENTORY.md) has no current candidate surface for the request right.

---

## Batch 6 — Family 6: Restraint event — Texas (placeholder)

OBLs in scope: TBD from obligations.md (restraint documentation).

*To fill in Batch 6.*

## Batch 7 — Family 7: §504 — parallel but distinct from IDEA

Four new cards. The §504 path is parallel to IDEA: distinct evaluation (§104.35), distinct placement decision (by a group), distinct reevaluation rhythm (§104.35(d)), distinct procedural safeguards (§104.36, hearing officer at district level, NOT SOAH). Dual-eligible students have accommodations in their **IEP**, not in a separate §504 plan — the data model's `eligibility_type` field at student entity routes the workflow. OBL-063 through OBL-067 are in [enforcement-map.md](../enforcement-map.md) (cluster 11) but not yet in the canonical register.

### OBL-063 — §504 child find + preplacement evaluation (34 CFR §104.35(a),(b))

- **Decision body**: LEA / §504 committee at the evaluation stage; the evaluation itself follows §104.35(b) — drawing from a variety of sources, validated for the specific purpose, conducted by trained personnel
- **Required ARD members**: N/A (§504 has no ARD; the §504 committee is a parallel body, not an ARD subtype). Required group composition per §104.35(c)(3): "a group of persons, including persons knowledgeable about the child, the meaning of the evaluation data, and the placement options" — practically: campus admin, gen-ed teacher, parent, evaluator if eval data is being discussed, anyone with direct knowledge.
- **Consent-holder**: parent (consent for §504 evaluation; required practice though §104 itself is silent on consent — OCR guidance + Texas practice treat as required)
- **Executor**: case_manager or §504 coordinator (drives the evaluation pipeline); specialist (administers assessments); administrator (LEA owner)
- **Notice recipients**: parent (procedural safeguards notice per OBL-066); auditor (eval-completed event)
- **Texas notes**: §504 child-find is **broader than IDEA** because §504's "qualified individual with a disability" definition is broader. Many students who don't qualify for IDEA still qualify for §504. Architecture: the referral pipeline (lift candidate `/pipeline` per LIFT-INVENTORY.md) routes both IDEA and §504 candidates through the same funnel; the divergence is at eligibility-determination, not at child-find. apps/web/ has no §504 surface yet — full greenfield lift per the refreshed LIFT-INVENTORY.

### OBL-064 — §504 placement decision by group (34 CFR §104.35(c))

- **Decision body**: §504 placement committee (group decision per §104.35(c)(3); NOT consensus-required like ARD, but a group)
- **Required ARD members**: N/A. Required §504-committee composition: "persons knowledgeable about the child, the meaning of the evaluation data, and the placement options" — at least three roles (per OCR guidance and the schema's `placementCommittee` jsonb), typically: administrator, gen-ed teacher (the one currently or imminently teaching), parent.
- **Consent-holder**: parent (consent for §504 placement implementation is standard Texas practice; §104 itself is less explicit than IDEA but Texas LEAs treat it as required)
- **Executor**: §504 coordinator / case_manager (drafts the §504 plan: handicap basis, ≥1 accommodation with description, committee composition documented)
- **Notice recipients**: parent (signed plan + procedural safeguards per OBL-066); each teacher of record (implements accommodations); auditor (plan-finalized event)
- **Texas notes**: The legacy substrate ships `section_504_plans` table + `validatePlanForFinalization()` (handicap basis, ≥1 accommodation with description, ≥2 committee members per §104.35(c)(3) interpreted as a group), but the apps/web/ UI is **completely absent**. The §504 plan is the parallel artifact to the IEP for students who qualify under §504 but not IDEA. For dual-eligible students, accommodations route into the IEP — the §504 plan is not created.

### OBL-065 — §504 periodic reevaluation (34 CFR §104.35(d))

- **Decision body**: §504 committee (group decision on reevaluation results)
- **Required ARD members**: N/A; §504 committee (same composition as OBL-064)
- **Consent-holder**: parent (for reevaluation, by Texas practice)
- **Executor**: specialist (administers reevaluation assessments); case_manager / §504 coordinator (drives the schedule)
- **Notice recipients**: parent (procedural safeguards + reevaluation results); auditor
- **Texas notes**: §104.35(d) is less specific than IDEA's triennial — "periodic reevaluation" with **"reevaluation procedures consistent with §300.300 through §300.311 of this title shall be considered to constitute compliance"** (i.e., using IDEA's reevaluation procedures meets the §504 standard, but they aren't required). Texas practice: most districts default to triennial. Substrate ships `nextReevaluationDueAt` + admin queue surfaces the bucket; apps/web/ doesn't ship a reevaluation workflow.

### OBL-066 — §504 procedural safeguards (34 CFR §104.36)

- **Decision body**: LEA (procedural; the safeguards include a notice + an impartial hearing process)
- **Required ARD members**: N/A
- **Consent-holder**: N/A (this is a delivery obligation)
- **Executor**: administrator (LEA owns the safeguards system); case_manager / §504 coordinator (delivers the notice at each required milestone)
- **Notice recipients**: parent (the safeguards notice at every §504 decision: identification, evaluation, placement, reevaluation, exit); auditor (notice-delivered event)
- **Texas notes**: §104.36 requires the LEA to **establish and implement** procedural safeguards: notice, opportunity to examine records, impartial hearing **with right to representation**, review procedure. **Texas distinction**: §504 hearing officer is **district-level**, NOT SOAH (SOAH handles IDEA due process). Architecture: the safeguards notice is a distinct artifact from the IDEA procedural-safeguards-notice (under §300.504); their content overlaps but the operative citations differ. apps/web/ has no §504 surface, so no §504 safeguards notice surface either.

---

## Batch 8 — Family 8: Records access dual-constraint

Two cards plus the operational note on which controls. Both records-access obligations are referenced in [obligation-interaction-map.md](obligation-interaction-map.md) and [enforcement-map.md](../enforcement-map.md) (OBL-047 is shown as ✅ enforced) but **neither has a formal tuple in [obligations.md](../obligations.md)** — extraction is a research gap. The cards below are drawn from primary federal text.

### "OBL-047" — Records access deadline for IDEA-eligible students (34 CFR §300.613)

- **Decision body**: LEA (procedural — the agency must comply on request)
- **Required ARD members**: N/A
- **Consent-holder**: requester is parent (with the same legal-party-of-student logic as ADR-0007 — biological/adoptive/surrogate parent, or adult student post-18)
- **Executor**: case_manager (assembles the records); administrator (LEA accountability); auditor (the records-access surface is also the auditor's read)
- **Notice recipients**: parent (the records themselves, plus the disclosure log entry per OBL-015); auditor (records-accessed event)
- **Texas notes**: **45 days OR before any meeting regarding the IEP, whichever is sooner.** This is operationally **stricter than FERPA** — if the parent requests records on day 5 before an ARD, the deadline is "before the ARD" (4 days), not 45 days. The "before any meeting" branch is what makes §300.613 dominant over §99.10 for IDEA-eligible students. Architecture: the records-request entity has both deadlines pre-computed at request-creation time, and the operative deadline is `min(record.requestedAt + 45 days, nextScheduledMeetingForStudent)`. Currently `✅` in enforcement-map cluster 6.

### "OBL-055" — Records access deadline under FERPA (34 CFR §99.10)

- **Decision body**: LEA (procedural)
- **Required ARD members**: N/A
- **Consent-holder**: requester is parent or eligible student (FERPA's age-of-eligibility transfer aligns with the IDEA transfer-of-rights mechanic at 18; for non-IDEA students FERPA controls earlier in some states' rules but in Texas they align)
- **Executor**: case_manager or records clerk; administrator (LEA owner)
- **Notice recipients**: parent (the records); auditor (disclosure log per OBL-015)
- **Texas notes**: **45 days from request.** No "before any meeting" branch — that's IDEA-specific. For §504-only students (eligibility_type = `section_504`), FERPA controls. For IDEA-eligible students, §300.613 controls (the IDEA-side deadline is stricter, so meeting it satisfies FERPA). Architecture: the operative deadline derivation depends on `eligibility_type` at the student entity — this is one of the routing decisions ADR-0006 names.

### Cross-constraint operational note

For any given record request, the system must:

1. Look up the student's `eligibility_type`.
2. If `idea` or `section_504_dual_with_idea`: apply §300.613 — pre-compute `min(45 days, nextMeetingDate)`.
3. If `section_504` only: apply §99.10 — 45 days flat.
4. If `child_find_in_progress`: apply §300.613 conservatively (the child-find inquiry is itself an IDEA-eligibility process).

The disclosure event itself (OBL-015) lands the same way regardless: an audit row with party, date, purpose, scope. The deadline calculation is what diverges.

---

## Batch 8 — Family 8: Records-access dual-constraint (placeholder)

OBLs in scope: OBL-047 (IDEA-side, 45 days OR before any meeting), OBL-055 (FERPA-side, 45 days), interaction.

*To fill in Batch 8.*

---

## Cross-cluster constraints (post-Batch-8)

Drawn from [obligation-interaction-map.md § Cross-cluster constraints](obligation-interaction-map.md). These are not new OBLs — they are *interactions between OBL cards* that the matrix must surface to keep the data model honest.

### CC-1 — BIP is part of IEP, not a sibling

OBL-028 (BIP distribution) treats the BIP as a child of the IEP, not a peer. Architecturally: `supportObligations.supportType` enum has a `bip` value; `bip` jsonb rides on the support row. **Matrix implication**: when a BIP is finalized/modified, the IEP version increments — the same audit-event chain (OBL-015 + the `iep_versions` snapshot tape). Distribution per OBL-028 piggybacks on OBL-044 (IEP distribution to implementers).

### CC-2 — PWN scope must align with consent revocation

OBL-014 (PWN) covers the LEA's notice of its proposed/refused actions; OBL-048 (consent for initial eval) and its kin cover the parent's consent. If a parent **revokes** consent (federally permitted under §300.300(b)(4) for initial services, more nuanced post-implementation), the LEA must PWN its acknowledgment + the operative effect (service termination). **Matrix implication**: consent-revocation is a state-machine event that triggers a PWN; it is not an obligation in itself but a downstream from OBL-048's consent-holder authority. Architecture: revocation route in legacy app + audit row; apps/web/ has consent inbox at `/parent/consents` but no revoke verb yet.

### CC-3 — Transition at 14 (Texas) interacts with transfer-of-rights at 17 (federal)

OBL-013 / OBL-030 (transition at 14) overlaps with OBL-018 (transfer-of-rights notice by 17) in the 14-to-17 window. **Matrix implication**: the IEP-in-effect when the student is 14, 15, 16, 17 must accumulate: 10-issue consideration (OBL-030), federal 4-domain block (OBL-031, starts at 16), and transfer-of-rights statement (OBL-018, no later than one year before 18). The IEP version's "transition section" is a single composed block backed by three independent requirements. Architecture: keep them as independently triggered entities, render as one section.

### CC-4 — Manifestation determination ARD ≠ annual ARD

OBL-058 (manifestation ARD) and OBL-004 (annual ARD) are both ARD-subtypes per OBL-010's composition, but they have **different gating**: annual ARD is required at 365-day cadence; manifestation ARD is triggered by the threshold-cross (OBL-057). **Matrix implication**: an annual ARD on the same day as a manifestation ARD is **two distinct meetings** with separate records, separate consensus determinations, separate audit chains — they don't merge even if held back-to-back. The state machine's `ardSubtype` enum keeps them separate.

### CC-5 — §504-only student attendance in IEP-team activities

Dual-with-IDEA students have accommodations in their IEP; §504-only students don't have an IEP. **Matrix implication**: a §504-only student should NOT appear in any IEP-team-required surface (ARD invitations, IEP distribution, annual review). Their parallel surfaces (§504 plan, §504 committee, §504 reevaluation) exist on the §504 path. The `eligibility_type` field at the student entity is the routing predicate — every persona-aware query must filter on it before showing IEP-only obligations.

### CC-6 — District calendar must be SHARED data

Multiple OBLs (school-day deadlines: OBL-001, OBL-007, OBL-019, OBL-057, OBL-058, OBL-059) depend on the district academic calendar. **Matrix implication**: the calendar (instructional days, breaks, summer boundary for OBL-003 rollover) is a **shared singleton** at the district level, not a per-student or per-IEP entity. The deadline calculator (ADR-0002) reads the district calendar. Every surface that displays a deadline must surface its underlying calendar source so the parent can see what counts as a "school day."

---

## Unresolved OBLs (MISSING SURFACE — Step 2C gap list)

Obligations marked ❌ in [enforcement-map.md](../enforcement-map.md) — substrate may or may not exist; UI/surface is absent in apps/web/. Step 2C will route these to the gap list. Pulled from enforcement-map cluster summary:

| OBL | Name | Cluster | Substrate | Surface gap |
| --- | --- | --- | --- | --- |
| OBL-022 | Prohibition on basing services on category / availability / convenience / configuration | Goal validators | Domain validator exists | No author-side affordance ensures the IEP service rationale isn't category-based |
| OBL-027 | Harmful-effects analysis — specific content required, not boilerplate | Goal validators | Domain validator exists | No author-side affordance distinguishes specific-content vs. boilerplate |
| OBL-029 | Alternate-assessment justification — three required fields | IEP content | Schema fields exist | No author-side three-field form |
| OBL-032 | Supplemental Accelerated Instruction (HB 4545) after STAAR/EOC failure | Texas SAI | Partial schema | No SAI workflow surface |
| OBL-034 | Section IX assessment-justification per-content-area | IEP content | Schema fields exist | No author-side per-content-area affordance |
| OBL-052 | Part C → Part B transition (third-birthday IEP) | Transition | — | No Part-C handoff surface |
| OBL-054 | WCAG 2.1 Level AA accessibility | Compliance | Tokens + Base UI primitives implicitly | No in-app conformance audit; no VPAT artifact |
| OBL-063 | §504 child find + preplacement evaluation | §504 | `section_504_plans` schema exists | No evaluation workflow (covered in Batch 7) |
| OBL-064 | §504 placement decision by group | §504 | `section_504_plans.placementCommittee` jsonb | No group-decision surface (covered in Batch 7) |

**Partial (⚠)** in cluster summary, included here because the surface gap is real even when substrate is present:

| OBL | Name | Substrate | Surface gap |
| --- | --- | --- | --- |
| OBL-035 | Signature ≠ agreement | Schema + ARD machine | Apps/web ARD prep ships attendance; agree/disagree affordance pending |
| OBL-065 | §504 periodic reevaluation | `nextReevaluationDueAt` + admin queue | Surfaces in queue; no reevaluation workflow |
| OBL-067 | §504 annual plan review | `nextAnnualReviewAt` + admin queue | Surfaces in queue; no review workflow |
| OBL-068 | *Endrew F.* progress-appropriate standard | Structural floor via OBL-011 | Substantive ambitiousness/appropriateness checker absent |

**Research-register gaps** (not in [obligations.md](../obligations.md) tuple register but referenced elsewhere):

- "OBL-047" — Records access deadline for IDEA-eligible students (§300.613) — covered in Batch 8, needs canonical tuple
- "OBL-055" — Records access deadline under FERPA (§99.10) — covered in Batch 8, needs canonical tuple
- "OBL-057" through "OBL-061" — Discipline + restraint cluster — covered in Batches 5/6, needs canonical tuples
- "OBL-066" — §504 procedural safeguards — covered in Batch 7, needs canonical tuple
- "OBL-070" — Indicator-13 monitoring — referenced in enforcement-map, surface partial at apps/web `/admin/compliance`

**Action**: research-register gaps need extraction into obligations.md tuples to make the citation graph consistent. Not blocking for Step 2B (journey templates) or Step 2C (surface chains) — the matrix carries the cards regardless of register location.

---

## Card count

| Family | Cards (new) | Cards (referenced from earlier batches) |
| --- | --- | --- |
| 1 — Initial eval → IEP | 11 | — |
| 2 — ARD lifecycle | 8 | OBL-010, 049, 045, 014 from Batch 1 |
| 3 — Notice + consent + records | 3 | OBL-014, 048, 007 |
| 4 — Transition | 5 | — |
| 5 — Discipline | 5 | OBL-014, 010, 045, 024 |
| 6 — Restraint | 2 | — |
| 7 — §504 | 4 | — |
| 8 — Records-access | 2 | OBL-015 |
| **Total** | **40 unique OBL cards** | 13 cross-references |

Coverage: every OBL in the [enforcement-map.md](../enforcement-map.md) clusters that has an ARD-or-LEA decision body or a parent-consent dimension. The remaining IEP-content validators (OBL-022, 027, 029, 032, 034) are listed in the gap table — they're single-actor obligations (case_manager validates), so the responsibility matrix is uniform for all of them; Step 2C will handle them as surface gaps.
