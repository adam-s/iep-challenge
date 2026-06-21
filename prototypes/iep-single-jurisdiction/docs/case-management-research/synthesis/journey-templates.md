# Journey templates — student arcs through the IEP lifecycle

**Purpose.** Where [responsibility-matrix.md](responsibility-matrix.md) is row-keyed by *obligation*, this doc is row-keyed by *time*. Each template walks a single student's arc from trigger to closure, annotated with which obligations arise at each milestone, which persona acts, and which surface in `apps/web/` (or lift-candidate in `prototypes/iep-app-shells/`) handles it.

This is the **temporal axis** that lets the surface chains in Step 2C be sequenced correctly — a teacher who needs to log a service-minute today is on a different timeline than the case manager who is drafting a post-FIE IEP for the same student.

<!-- markdownlint-disable MD024 -->
<!-- Journey templates use parallel subheadings (Milestones / Failure modes / Surface coverage) per design. -->

**Pairs with:**

- [obligation-interaction-map.md](obligation-interaction-map.md) — the family DAGs this doc dramatizes.
- [responsibility-matrix.md](responsibility-matrix.md) — every OBL-* reference resolves to a row there.
- [LIFT-INVENTORY.md](../../../prototypes/iep-app-shells/LIFT-INVENTORY.md) — the prototype lift candidates referenced in the "Surface" column.

## Template shape

Each journey gives:

1. **Trigger** — what initiates the arc.
2. **Duration** — typical timeline, with statutory deadlines highlighted.
3. **Personas involved** — who acts across the arc.
4. **Milestones** — ordered list. Each milestone has:
   - **When** — relative day/week/month.
   - **Trigger** — what makes this milestone fire.
   - **Persona** — who acts.
   - **Action** — what they do.
   - **OBLs** — references to the responsibility matrix.
   - **Surface** — where in `apps/web/` (or a lift candidate); `GAP` if no surface exists yet.
   - **Edge cases** — common variants, failure modes, the things that go wrong.
5. **Branches** — when this arc forks into another (e.g. ELIGIBLE vs NOT ELIGIBLE; YES manifestation vs NO).

## Eight journeys to template

- [x] **Journey 1 — Initial-eval arc**.
- [x] **Journey 2 — Annual ARD arc**.
- [x] **Journey 3 — Amendment arc** (without meeting).
- [x] **Journey 4 — Discipline arc** (with stay-put + manifestation).
- [ ] **Journey 5 — Transition arc** (age 14 → 18).
- [ ] **Journey 6 — §504 arc**.
- [ ] **Journey 7 — Records-access arc**.
- [ ] **Journey 8 — Consent-revocation arc**.

Journey 1 established the shape. The other seven follow it.

---

## Journey 1 — Initial-eval arc

**Trigger.** Referral for special-education evaluation arrives at the LEA. Sources: teacher, parent, MTSS team, outside provider, self-referral.

**Duration.** ~75-90 school days from referral to IEP-in-effect, in the typical case. Two statutory clocks dominate:

- 45 school days from parent consent to FIE completion (OBL-001).
- 30 calendar days from FIE completion to post-FIE ARD (OBL-002).

**Personas involved.** `case_manager` (drives the arc), `specialist` (evaluator — administers the FIE), `administrator` (LEA rep, signs PWN + chairs ARD), `guardian` (consent + ARD participation), `teacher` (gen-ed and special-ed teachers at the ARD + implementers post-ARD), `auditor` (records every state transition).

**Branches at end.** ELIGIBLE under IDEA → IEP path (continues into this journey). NOT ELIGIBLE under IDEA but qualifying under §504 → Journey 6. NOT ELIGIBLE under either → arc closes with PWN of refusal.

### Milestones

#### M1 — Referral received

- **When:** Day 0 of the arc.
- **Trigger:** Concern surfaced (teacher observation, parent request, MTSS escalation, screening result, outside-provider report).
- **Persona:** `administrator` (campus admin or §504/SpEd coordinator triages); `case_manager` (assigned if SpEd path is opened).
- **Action:** Log the referral. Decide whether to open a SpEd path (FIE) or a §504 path (Journey 6). The "child find" floor is broader than IDEA — many referrals get logged but resolve before consent.
- **OBLs:** *(implicit child-find: 34 CFR §300.111; not yet a tuple in obligations.md — research-register gap)*.
- **Surface:** `GAP` in `apps/web/`. Legacy apps had no referral-pipeline surface; rebuild hasn't reached it. **Lift candidate:** prototype `/pipeline` → `apps/web/admin/referrals` (greenfield per LIFT-INVENTORY; new `referrals` table + state enum).
- **Edge cases:**
  - Referral arrives from an outside provider with an IEE attached → consider the IEE per §300.502(c).
  - Referral involves a transferring student → Journey is OBL-050/051 (record transmittal + comparable services), not initial-eval.
  - Texas-specific: TEC §38.018 child-find for dyslexia routes through Specific Learning Disability evaluation under IDEA, not §504.

#### M2 — Consent for initial evaluation requested

- **When:** Day 0-7. The LEA must request consent in writing "within a reasonable time" after the referral.
- **Trigger:** Decision at M1 to open a SpEd path.
- **Persona:** `case_manager` (drafts consent form + PWN); `administrator` (LEA rep signs the PWN).
- **Action:** Issue a Prior Written Notice (OBL-014) with the consent-for-evaluation form attached. Notice describes the proposed evaluation, areas of suspected disability, assessors. Language-routed per OBL-016 (parent's native language).
- **OBLs:** OBL-014 (PWN), OBL-016 (LEP language access), OBL-021 (Spanish-mandatory if home language is Spanish), OBL-048 (consent — the request itself; consent attaches at parent decision).
- **Surface:** `GAP` in `apps/web/` for the consent-request authoring side. Legacy apps had it; rebuild has `/parent/consents` (consent inbox, family-side) but no case-manager-side consent-request drafter. **Lift candidate:** the responsibility chain is in Batch 1 OBL-048; surface chain TBD in Step 2C.
- **Edge cases:**
  - Parent unreachable after good-faith effort → §300.300(a)(3) allows the LEA to proceed only after documented attempts; rare and high-risk.
  - Parent declines initial eval → arc closes with that refusal PWN'd (no further LEA action without due-process pursuit).
  - Dual legal parents with conflicting consent → Texas Family Code allows either parent to consent (with edge cases per ADR-0007); architecture surfaces both responses, does not auto-resolve.

#### M3 — Parent consents → 45-school-day FIE clock starts

- **When:** Day 0 of the FIE clock (whenever signed). Typically Day 7-21 from referral.
- **Trigger:** Signed consent received.
- **Persona:** `guardian` (consents); `case_manager` (records consent receipt, starts the clock); `specialist` (notified to begin assessments).
- **Action:** Record consent. The 45-school-day deadline (OBL-001) is now computed from the consent date + the district calendar. Summer rollover (OBL-003) applies if the FIE would otherwise complete within 45 calendar days of the last instructional day.
- **OBLs:** OBL-048 (consent recorded), OBL-001 (45-school-day clock), OBL-003 (summer rollover when applicable).
- **Surface:** `GAP` in `apps/web/`. The consent-signed event needs to fire the clock; deadline calculator (ADR-0002) computes the target. Legacy apps had it.
- **Edge cases:**
  - Parent revokes consent during the 45-day window → arc terminates per OBL-048 revocation path; FIE work stops; partial findings not used.
  - Texas TEC §29.004(a)(1) absence extension: if the student is absent ≥3 school days during the 45-day window, the LEA may extend by the days of absence. Calculator handles this.

#### M4 — FIE conducted (multi-disciplinary)

- **When:** Day 1-45 of the FIE clock.
- **Trigger:** Consent in M3.
- **Persona:** `specialist` (evaluator — leads). Multi-disciplinary team may include speech-language pathologist, OT, PT, school psychologist depending on suspected disability areas.
- **Action:** Administer assessments in every area of suspected disability (§300.304(c)(4)). Drawn from a "variety of sources" (§300.304(b)(1)). Texas adds the autism supplement (OBL-025 — 11 strategies considered) and VI supplement (OBL-026 — four required evaluations + braille presumption) when those areas are suspected.
- **OBLs:** OBL-001 (deadline gate), OBL-025 (autism if applicable), OBL-026 (VI if applicable), OBL-027 (harmful-effects analysis: specific content, not boilerplate — relevant when LRE will be considered at the post-FIE ARD).
- **Surface:** `apps/web/` ships `/specialist/evaluations/[id]` (eval detail with state-conditional cards) + `/specialist/evaluations/[id]/assessments/new` (add assessment). State machine: `consent_pending → in_progress → report_drafted → report_finalized`. Currently the most-shipped specialist arc.
- **Edge cases:**
  - Reevaluation case (triennial OBL-005 or earlier-triggered) → Journey is actually a REED-mediated reevaluation, not initial. The REED (OBL-006) is the upstream guard.
  - Independent Educational Evaluation request → §300.502, LEA can fund or initiate due process; the IEE results are considered at the ARD but don't replace the FIE.
  - Texas TEC §29.0041 includes psychological-evaluation-by-LSSP requirements that interact with the FIE composition.

#### M5 — FIE report finalized

- **When:** Day 30-45 of the FIE clock (with buffer for ARD prep).
- **Trigger:** All assessments complete; eval team consensus on findings.
- **Persona:** `specialist` (evaluator drafts + finalizes); `case_manager` (receives report, prepares ARD invitations).
- **Action:** Report contains: assessment results per area, integration of findings, eligibility recommendation, suspected disability category(ies) per §300.8, suggested supports if eligible. The 30-calendar-day post-FIE ARD clock (OBL-002) starts ticking from this finalization.
- **OBLs:** OBL-001 (deadline met or missed), OBL-002 (30-day post-FIE ARD clock starts).
- **Surface:** `apps/web/` `/specialist/evaluations/[id]` with finalize-report-card (state `report_drafted → report_finalized`). Shipped.
- **Edge cases:**
  - Findings are equivocal or split across team → ARD adjudicates; report should not pre-empt the eligibility decision.
  - Eval report dual-flags IDEA + §504 candidacy → eligibility decision at the post-FIE ARD must address both; if NOT-IDEA-but-§504, branch to Journey 6.

#### M6 — Post-FIE ARD scheduled

- **When:** Day 45 → Day 75 (30 calendar days post-FIE).
- **Trigger:** FIE report finalized.
- **Persona:** `case_manager` (schedules + invites); `administrator` (LEA rep confirms attendance); `guardian` (receives 5-school-day notice per OBL-007).
- **Action:** Issue 5-school-day ARD notice to parent (OBL-007). Roster check (OBL-010) — required members for a post-FIE ARD include the evaluator (someone who can interpret eval results). PWN attached describing the proposed eligibility determination + IEP development.
- **OBLs:** OBL-002 (30-calendar-day deadline), OBL-007 (5-school-day notice), OBL-010 (composition: lea_rep, parent, gen_ed_teacher if applicable, special_ed_teacher, evaluator), OBL-014 (PWN), OBL-049 (excusal procedure if a required member can't attend).
- **Surface:** `apps/web/` `/case-manager/meetings/[meetingId]/prep` ships the ARD prep with attendance panel + roster check. Notice authoring TBD (gap noted in matrix Batch 1).
- **Edge cases:**
  - Parent can't attend → reschedule with another 5-school-day notice cycle, OR proceed with written participation per §300.322, OR excusal procedure (OBL-049) — depends on which.
  - Summer rollover (OBL-003): if FIE finalizes within ≤45 calendar days of last instructional day, ARD is "no later than 15th school day of the following year."
  - Texas TEC §29.005 requires the ARD member roster to include explicit roles, not just bodies.

#### M7 — Post-FIE ARD convenes

- **When:** Day 75 (or earlier, often Day 60-70).
- **Trigger:** ARD convening.
- **Persona:** All required ARD members per OBL-010. `administrator` typically chairs as LEA rep.
- **Action:** Two decisions made in one meeting: **(1)** Eligibility determination — applying §300.306 + §300.8 + Texas eligibility additions to the FIE findings. **(2)** If ELIGIBLE → develop the initial IEP collaboratively (PLAAFP from FIE → annual goals → services → placement → special factors). Consensus per OBL-038 (no majority vote).
- **OBLs:** OBL-010 (composition), OBL-011 (IEP content — measurable annual goals with 4 components), OBL-013/030/031 (transition consideration if student is ≥14), OBL-037 (per-attendee signature + agree/disagree), OBL-038 (consensus, no vote), OBL-045 (special factors — 6 considerations), OBL-048 (consent for initial services attaches at ARD-close if parent agrees), OBL-035 (signature ≠ agreement).
- **Surface:** Major `GAP` in `apps/web/`. ARD-prep is shipped; the actual ARD-convening / IEP-authoring composite is not. Legacy apps had `/case-manager/[iepVersionId]/...` for the IEP composer; rebuild has goal-new + goal-edit but not the full version-level composer. **Lift candidates:** prototype `/composer` (lift-after-polish; bolt onto a future version-scoped composer route) + `/composer/goal` (lift-ready — SMART rubric onto shipped goal editor).
- **Edge cases:**
  - No consensus on eligibility OR IEP content → 10-school-day recess (OBL-019) UNLESS active-physical-danger or expellable-offense carve-out applies (rare at initial eval).
  - Parent disagrees but signs the IEP → signature is attendance only (OBL-035); disagree is recorded separately (OBL-037); subsequent dispute path opens (mediation / due process).
  - Eligibility under multiple categories → primary + secondary; school must list both.
  - Transition-age student (≥14) at initial eval → OBL-013/030 trigger at this first IEP; courses-of-study + transition assessments must be in place.

#### M8 — Consent for initial services

- **When:** At ARD close, or shortly after.
- **Trigger:** ARD determined eligibility AND drafted IEP.
- **Persona:** `guardian` (consents to initial services); `case_manager` (records consent).
- **Action:** Separate from OBL-048's evaluation consent — this is consent to *begin* services. §300.300(b). Parent can consent in full, in part (specific services), or refuse.
- **OBLs:** OBL-048 (consent-holder authority); OBL-014 (PWN at LEA's action of providing services).
- **Surface:** `GAP` in `apps/web/` for the consent-for-services authoring/capture. Legacy apps had it.
- **Edge cases:**
  - Parent consents in part → LEA may NOT pursue due process to override; can only provide consented services (§300.300(b)(3)).
  - Parent refuses initial services entirely → LEA is relieved of the FAPE obligation for that student; arc closes; future referrals reopen it.
  - Parent revokes consent for ALL special education at any point after initial services → §300.300(b)(4); LEA provides PWN of effect, then ceases services (Journey 8 — consent-revocation arc).

#### M9 — Implementation begins

- **When:** Day 75-90 (within "as soon as possible" per OBL-008).
- **Trigger:** Consent for initial services in M8.
- **Persona:** `case_manager` (distributes IEP per OBL-044); each `teacher` named in service lines (instruction + accommodations); each `specialist` named in related services.
- **Action:** Distribute IEP to every implementer. Texas extends distribution to every educating teacher under 19 TAC §89.1075(d) — not just IEP-implementers. Each implementer acknowledges receipt; case_manager tracks acknowledgments. Service-minute logging begins.
- **OBLs:** OBL-008 (implementation as soon as possible), OBL-044 (distribution), OBL-023 (frequency, duration, location documented per service line — F/D/L), OBL-009 (progress reporting at least as often as report cards).
- **Surface:** `GAP` in `apps/web/`. Legacy apps had `/case-manager/[iepVersionId]/services` + service-minute logs; rebuild has not reached either. **Lift candidates:** prototype `/log/service` → `apps/web/case-manager/...services/log` (lift-ready); prototype `/log/behavior` + `/fba` for BIP students (lift-ready, bundle).
- **Edge cases:**
  - Implementer change mid-year → re-distribute the IEP to the new teacher; the re-distribution is its own audit event.
  - BIP students → BIP distribution is separate from IEP distribution (OBL-028); broader fan-out (every educating teacher, not just service-line teachers).
  - Service started but not delivered as planned → F/D/L gap; OBL-023 wants the actual delivery logged so audit can prove fidelity.

#### M10 — First annual ARD scheduled (≤365 days later)

- **When:** Day 365 from the post-FIE ARD.
- **Trigger:** OBL-004 deadline.
- **Persona:** `case_manager` (begins scheduling at T-30); `administrator`; full ARD roster.
- **Action:** This is the **transition into Journey 2** — Annual ARD arc. The initial-eval arc closes here.
- **OBLs:** OBL-004 (annual ARD by 365 days).
- **Surface:** Journey 2.

### Failure modes (where this arc breaks today)

1. **45-day FIE deadline missed.** Detection: deadline calculator. Recovery: extend with parent agreement (rare), or accept the failure + remediate (FAPE liability). `apps/web/` doesn't yet ship a deadline dashboard; specialist queue at `/specialist` shows state but not days-to-deadline.
2. **30-day post-FIE ARD missed.** Same shape; calendar-day deadline. Often missed because the FIE-to-ARD scheduling has multiple parents/staff to coordinate.
3. **Consent never returned.** Arc stalls indefinitely if no follow-up. Need a T+14 / T+30 follow-up cadence; not currently surfaced anywhere.
4. **ARD composition incomplete (required member absent without excusal).** `quorumGate` blocks convening. Detection good; recovery (rescheduling) is fine but adds days.
5. **Parent doesn't read English / Spanish.** OBL-016 + OBL-021. Translation queue exists in legacy substrate; apps/web/ surfaces TBD.
6. **PLAAFP narrative lifted verbatim from FIE without integration.** OBL-011 wants measurable goals based on PLAAFP; if the PLAAFP is a copy-paste, the goals are weak (OBL-068 Endrew-F gap).

### Surface coverage summary

| Milestone | apps/web/ surface | Status |
| --- | --- | --- |
| M1 referral | none | `GAP` — lift `/pipeline` |
| M2 consent request | none | `GAP` — Step 2C |
| M3 consent recorded | none | `GAP` — Step 2C |
| M4 FIE conducted | `/specialist/evaluations/[id]` + assessments | shipped |
| M5 FIE finalized | `/specialist/evaluations/[id]` (finalize card) | shipped |
| M6 ARD scheduled | `/case-manager/meetings/[meetingId]/prep` (partial) | shipped (notice authoring TBD) |
| M7 ARD convenes | none | `GAP` — major; lift `/composer` + `/composer/goal` |
| M8 services consent | none | `GAP` — Step 2C |
| M9 implementation | `/case-manager/students/[id]` (read) | `GAP` — services log; lift `/log/service` |
| M10 annual ARD | (Journey 2) | — |

**Five of ten milestones have no apps/web/ surface today.** This arc — the most foundational student arc — is the largest concentration of surface gaps in the rebuild. Step 2C's surface chains will use this journey as the primary driver for what to lift next.

---

## Journey 2 — Annual ARD arc

**Trigger.** A student has an IEP in effect; the 365-day clock from the prior ARD is approaching.

**Duration.** Prep typically begins T-90 (90 days before deadline). The hard ceiling is T-0 (day 365). Most ARDs convene between T-30 and T-7.

**Personas involved.** `case_manager` (drives), `administrator` (LEA rep, chairs), `teacher` (gen-ed + special-ed required at the ARD), `specialist` (related-service-provider required if their service is discussed), `guardian` (required ARD member; consent on resulting changes via signature), `auditor`.

**Branches.** Consensus → IEP updated, version incremented. No-consensus → 10-school-day recess (OBL-019). Recess + reconvene → consensus OR no-consensus-after-recess (implementation proceeds with the LEA's proposed IEP; parent retains dispute rights). Interim-revision trigger (OBL-024) outside the annual window → Journey 3 (amendment) OR an off-cycle ARD that itself runs Journey 2's middle.

### Milestones

#### M1 — T-90 detection

- **When:** ~90 days before the OBL-004 deadline.
- **Trigger:** Deadline calculator (ADR-0002) surfaces upcoming annual ARDs in the case manager's queue.
- **Persona:** `case_manager` (sees the deadline chip on caseload).
- **Action:** Begin gathering progress data. Notify teachers that their input will be needed. Identify any new evaluation needs (triggers OBL-005 triennial reeval, OBL-006 REED).
- **OBLs:** OBL-004 (deadline).
- **Surface:** `apps/web/` `/case-manager` ships caseload with counts. Deadline chips per student TBD. **Lift candidate:** prototype `/queue` patterns + `/dashboards/ops` past-due table.
- **Edge cases:**
  - Student is also approaching triennial (every 3 years per OBL-005) → the annual ARD and the post-reevaluation ARD may be combined; REED runs first.
  - Student transferred from another district within the past year → annual ARD count from the receiving-ARD date, not from the sending-district ARD.
  - Student aging into a new requirement (transition trigger at 14, transfer-of-rights at 17) → flag at T-90 so the IEP draft accounts for it.

#### M2 — T-30 alert + draft prep

- **When:** ~30 days before deadline.
- **Trigger:** Calculator escalates urgency.
- **Persona:** `case_manager`; `teacher` (provides progress data on goals + observations on accommodations); `specialist` (provides related-service data).
- **Action:** Compile progress on each goal (per OBL-009 progress reporting cadence — by this point the case manager has 2-3 progress reports' worth of data). Draft updates to PLAAFP, goals, services. Decide on amendments (note: in-IEP amendments at the annual ARD do NOT use the amendment-without-meeting path — OBL-020 — that path is only for *outside* the annual window).
- **OBLs:** OBL-011 (IEP content review), OBL-009 (progress data feeds the review).
- **Surface:** `apps/web/` ships `/case-manager/students/[id]` (student detail) + `/case-manager/students/[id]/goals/[goalId]/edit` (goal editing). Progress reports are a `GAP`. **Lift candidates:** prototype `/composer/progress-note` (lift-after-polish) + `/monitoring/[id]` (per-student wired probes — lift-ready).
- **Edge cases:**
  - Goals show no progress → OBL-068 *Endrew F.* substantive-appropriateness concern; the new IEP should explain the lack of progress and propose changed strategies, not just re-up the same goal.
  - New BIP or BIP modification needed → OBL-028 distribution; the annual ARD is the venue.
  - Texas autism supplement (OBL-025) — re-consider all 11 strategies annually; VI supplement (OBL-026) — re-evaluate annually; harmful-effects (OBL-027) re-do.

#### M3 — T-21 to T-14 roster + special-factors prep

- **When:** ~2-3 weeks before deadline.
- **Trigger:** Date for the ARD locked in.
- **Persona:** `case_manager`; `administrator` (LEA rep confirmed).
- **Action:** Build the roster per OBL-010. For an annual ARD: `lea_rep`, `parent`, `gen_ed_teacher` (if applicable), `special_ed_teacher`. Evaluator NOT required unless eval results are being discussed. Identify any required member who can't attend → OBL-049 excusal procedure (written parent + LEA agreement + written input from excused member). Pre-fill the 6-factor special-factors consideration (OBL-045) so the team can quickly confirm at the meeting.
- **OBLs:** OBL-010 (composition), OBL-049 (excusal), OBL-045 (special factors).
- **Surface:** `apps/web/` ships `/case-manager/meetings/[meetingId]/prep` with attendance panel (`listParticipantCandidates` from rights graph, quorum chip). Excusal flow + special-factors pre-fill are partial. **Lift candidates:** prototype `/family/meeting-prep` (lift-ready) for the parent-side pre-meeting corridor.
- **Edge cases:**
  - Required member unavailable on the proposed date → reschedule OR excuse (OBL-049). Parent has the right to veto a proposed date.
  - Student is transition-age (≥14) → student must be invited (§300.321(b)(1)). If student doesn't attend, LEA must take other steps to ensure their preferences are considered.
  - Agency-rep needed for transition (post-school services agency) → parent consent required for the invitation (§300.321(b)(3)).

#### M4 — T-5 ARD notice issued

- **When:** ~5 school days before the ARD.
- **Trigger:** Roster finalized; meeting date locked.
- **Persona:** `case_manager` (drafts + delivers); `administrator` (LEA rep signs).
- **Action:** Issue ARD notice per OBL-007. Includes: date/time/location, purpose (annual review), who will attend, parent rights including right to bring others. Attach PWN (OBL-014) describing proposed IEP changes. Language-routed per OBL-016/021.
- **OBLs:** OBL-007 (5-school-day notice), OBL-014 (PWN), OBL-016 (LEP language access), OBL-021 (Spanish IEP copy upon completion).
- **Surface:** `GAP` in `apps/web/` for notice authoring. **Step 2C** will route this to the lift queue.
- **Edge cases:**
  - Parent waives the 5-school-day window in writing → ARD can be held sooner. Waiver is its own audit event.
  - Last-minute change in attendees → re-issue notice (some districts; conservative interpretation of §300.322).
  - PWN content doesn't match the actual ARD discussion → not a procedural violation at the notice step, but creates downstream OBL-014 problems at finalize.

#### M5 — ARD convenes

- **When:** Day 0 of the meeting.
- **Trigger:** Notice delivered, roster present.
- **Persona:** All required ARD members. `administrator` chairs.
- **Action:** Convene (state machine: `awaiting_meeting → in_meeting`). Check quorum (per OBL-010 + OBL-049). Run through: progress on prior goals, PLAAFP updates, special-factors consideration (OBL-045 — record decision on each of 6), proposed goals/services/placement, accommodation changes. Consensus per OBL-038 (no majority vote).
- **OBLs:** OBL-010 (composition), OBL-045 (special factors), OBL-038 (consensus).
- **Surface:** `GAP` in `apps/web/`. Legacy apps had a meeting-in-session surface; rebuild has not reached it. **Lift candidate:** prototype `/composer` (the IEP authoring view).
- **Edge cases:**
  - Required member arrives late → does ARD start without them? Strict reading: no (composition not met); pragmatic: brief recess, document the delay.
  - Excused member's written input not yet provided → quorum is technically unmet; reconvene OR proceed if parent agrees to waive.
  - Meeting runs long → may continue another day; meeting is one event in the audit log even if multi-session.

#### M6 — Consensus point

- **When:** End of the meeting (or after recess).
- **Trigger:** ARD has discussed everything; time to decide.
- **Persona:** All required members; LEA rep facilitates consensus.
- **Action:** Either **(A)** Consensus reached → move to M7a; or **(B)** No-consensus → move to M7b (OBL-019 recess).
- **OBLs:** OBL-038 (consensus mechanism), OBL-019 (recess on no-consensus).
- **Surface:** `apps/web/` `/case-manager/meetings/[meetingId]/prep` includes `consensusReachedAction` server action (`in_meeting → reconciled` transition). Shipped.
- **Edge cases:**
  - Partial consensus (most items agreed, one item not) → can the ARD finalize the agreed parts and recess on the disputed item? Texas guidance: yes if the disputed item is severable; no if it's load-bearing for the rest (e.g., placement). Case-by-case judgment.
  - LEA rep believes consensus is reached but parent disagrees → recess is parent's right (OBL-019); LEA cannot force consensus.
  - **Carve-outs from recess**: active physical danger to others OR expellable offense — these block the OBL-019 recess. Rare at annual ARD.

#### M7a — Consensus path: signatures, agree/disagree, IEP version increment

- **When:** Same day as consensus.
- **Trigger:** M6 outcome (A).
- **Persona:** All attendees sign; LEA rep + administrator sign in role.
- **Action:** Capture two distinct fields per attendee (OBL-035 + OBL-037):
  1. Signature = attendance (every attendee).
  2. Agree/disagree indication = position (parent, adult student, administrator have explicit agree/disagree).
  Draft Section XV statement of disagreement if any required participant indicates disagreement. IEP version increments. PWN drafted with the 7 §300.503(b) fields. State machine: `reconciled → recording → finalized.locked`.
- **OBLs:** OBL-035 (signature semantic), OBL-037 (per-attendee signature + agree/disagree), OBL-014 (PWN), OBL-011 (IEP content).
- **Surface:** Signature-and-agree affordance is `⚠ partial` in `apps/web/`. Legacy app has it; rebuild has the in-meeting transition wired but not the signature-ceremony UI. **Lift candidate:** prototype `/composer` finalize section.
- **Edge cases:**
  - LEA rep disagrees with committee consensus → rare; documented; doesn't block finalization but is a flag.
  - Parent attends but doesn't sign → attendance is still recorded; "did not sign" is its own state.
  - Audit log gets the `ard.signed` + `ard.finalized` events; IEP version snapshot is persisted (load-bearing for time-travel per the two-tapes pattern).

#### M7b — No-consensus path: 10-school-day recess

- **When:** End of the meeting where consensus failed.
- **Trigger:** M6 outcome (B).
- **Persona:** `case_manager` (schedules reconvene); `guardian` (the recess is parent's right).
- **Action:** State machine: `in_meeting → recess_pending → adjourned_recording → forced_implementation` (if no consensus after recess). 10 school days from the no-consensus point. Re-issue notice (OBL-007) for the reconvene unless waived. Capture written statement of disagreement (Section XV of Model Form).
- **OBLs:** OBL-019 (recess), OBL-007 (notice for reconvene).
- **Surface:** `GAP` in `apps/web/` for recess management. Legacy app had it.
- **Edge cases:**
  - Active-physical-danger or expellable-offense carve-out → recess NOT available; LEA may proceed (rare at annual ARD).
  - Parent agrees to waive recess and accept the LEA's proposal → ARD-without-consensus closes; LEA's proposal is the IEP; parent retains dispute rights (mediation/due process).
  - 10-school-day deadline missed → procedural violation; FAPE liability.

#### M8 — Post-ARD: PWN, distribution, audit

- **When:** Within days of finalization (post-M7a) OR forced-implementation (post-M7b).
- **Trigger:** IEP version finalized.
- **Persona:** `case_manager` (drives); each `teacher` + `specialist` named in service lines (receives + acknowledges); `guardian` (receives signed IEP copy in language per OBL-021); `auditor`.
- **Action:** Distribute IEP per OBL-044. Texas extends to every educating teacher (OBL-028 path for BIP; 19 TAC §89.1075(d) for general distribution). Send PWN to parent with the 7-field content. Translate to Spanish if home language is Spanish (mandatory) or other language (good-faith). Implementation begins "as soon as possible" (OBL-008). Service-minute logging continues.
- **OBLs:** OBL-014 (PWN), OBL-044 (distribution), OBL-021 (translation), OBL-008 (implementation), OBL-023 (service-line F/D/L documented), OBL-015 (audit log).
- **Surface:** `apps/web/` ships `/admin/pwns` (PWN queue, district-wide) + `/parent/notices/[id]` (parent ack) + `/parent/pwns/[id]` (PWN detail). Distribution-side acknowledgment-tracking is `GAP`. **Lift candidate:** prototype `/log/service` for service-delivery tracking.
- **Edge cases:**
  - PWN bounce back (parent didn't acknowledge in 30 days) → escalation; some districts attempt phone follow-up.
  - Teacher acknowledgment never returned → re-distribution; case manager has to chase.
  - BIP students → BIP distribution per OBL-028 is a SEPARATE event from IEP distribution (broader fan-out).

#### M9 — Next annual (closes back into Journey 2)

- **When:** Day 365 from this annual ARD.
- **Trigger:** OBL-004 deadline.
- **Persona:** `case_manager` (re-detects at T-90).
- **Action:** Re-entry into Journey 2 from M1. This arc is **recurring**.
- **OBLs:** OBL-004 (annual ARD).
- **Surface:** Journey 2 re-enters.

### Failure modes

1. **365-day deadline missed.** Hard ceiling; failure is procedural + substantive. Detection: calculator; recovery: hold the ARD immediately + document the delay's cause + assess FAPE harm.
2. **Quorum unmet at convening.** `quorumGate` blocks the `awaiting_meeting → in_meeting` transition. Detection good; recovery is reschedule.
3. **Special-factors consideration missing one of six.** `recordingGate` blocks `in_meeting → recording`. Detection good.
4. **PWN drafted without all 7 §300.503(b) fields.** `pwnDraftedMutation` validator catches at save; at-send gate catches again.
5. **Parent indicated disagreement but Section XV statement never captured.** Procedural gap; the statement is the precondition for many dispute paths.
6. **IEP version finalized but never distributed.** `audit_logs` shows finalize but no distribution events; surface should flag.

### Surface coverage

| Milestone | apps/web/ surface | Status |
| --- | --- | --- |
| M1 T-90 detection | `/case-manager` (caseload) | partial (no deadline chips) |
| M2 T-30 draft prep | `/case-manager/students/[id]` + goal edit | partial (no progress reports) |
| M3 roster + factors | `/case-manager/meetings/[meetingId]/prep` | shipped |
| M4 5-day notice | none | `GAP` |
| M5 ARD convenes | partial (transitions only) | `GAP` (no in-meeting surface) |
| M6 consensus point | server-action wired | shipped (data transition only) |
| M7a consensus path | partial (no signature ceremony) | `GAP` |
| M7b recess path | none | `GAP` |
| M8 post-ARD | `/admin/pwns`, `/parent/notices/[id]` | partial (no distribution tracking) |
| M9 next annual | re-enters M1 | — |

**Six of nine milestones have surface gaps.** The annual ARD is the most-frequent IEP event per student; closing these gaps moves the rebuild closer to parity with legacy.

---

## Journey 3 — Amendment arc (without meeting)

**Trigger.** A change to the IEP is needed *outside* the annual-ARD window, AND the change is in the green-zone (scope allows amendment-without-meeting). Examples: clarification of a service-line description, correcting a typo, changing the location of a service line within the same setting, updating contact info.

**Duration.** Typically a few days to a week. No statutory deadline imposed *on the amendment itself*; the underlying change (e.g., a new service to address regression) may have its own urgency.

**Personas involved.** `case_manager` (drives, validates scope, drafts text); `administrator` (LEA rep, signs the amendment); `guardian` (signs the amendment); each `teacher` / `specialist` who must be informed.

**Branches.** Scope check fails → red-zone item → must be a full ARD (route to Journey 2 logic, off-cycle). Scope check passes → continue. Parent declines → must convene a full ARD if the LEA still wants the change.

### Milestones

#### M1 — Change needed

- **When:** Day 0 of the arc.
- **Trigger:** Case manager identifies a needed change (often from teacher input, parent request, progress data, or schedule shift). OBL-024 triggers (lack of progress, reeval results, parent info, anticipated needs, "other matters") may prompt this.
- **Persona:** `case_manager` (typically); `guardian` may also initiate (e.g., schedule change for a sibling-related logistics shift).
- **Action:** Articulate the proposed change in writing. Cite the trigger.
- **OBLs:** OBL-024 (interim revision triggers — surfaces the rationale).
- **Surface:** `GAP` in `apps/web/`. Legacy apps had `/case-manager/amendments/new`; rebuild has not reached it.
- **Edge cases:**
  - Parent-initiated change → LEA still owns the validation. Document parent's request as the trigger.
  - Change is reactive to an incident (behavior event, restraint, transfer-in) → log the incident as the antecedent.

#### M2 — Scope validation (the load-bearing step)

- **When:** Day 0-1.
- **Trigger:** Proposed change in M1.
- **Persona:** `case_manager`.
- **Action:** Run the scope check. **Red-zone fields** (per 19 TAC §89.1050(d)) that **CANNOT** use amendment-without-meeting:
  1. Eligibility category
  2. Placement (LRE level, setting type)
  3. Manifestation determination
  4. Annual ARD itself
  Plus federally implied red-zone: anything that changes the ESY decision, the post-secondary transition plan structure, the special-factors determinations. **Green-zone fields**: service-line F/D/L tweaks within the same placement, accommodation tweaks, contact info, narrative clarifications, dates within ranges already set.
- **OBLs:** OBL-020 (scope and exclusions).
- **Surface:** `GAP` in `apps/web/`. Legacy apps had `amendmentInScope` guard in `packages/domain/src/machines/ard/amendment-scope.ts`. Surface is needed.
- **Edge cases:**
  - Borderline case (a service-minute change crosses a placement threshold?) → err on the side of full ARD.
  - Multi-field amendment with some green-zone and some red-zone → red-zone tail wags the dog; must be full ARD.
  - The validator must be **conservative** — a permissive validator that lets a red-zone amendment through is a FAPE-liability vector.

#### M3a — Green-zone path: draft amendment text + parent agreement

- **When:** Day 1-3.
- **Trigger:** Scope check passes (M2 green).
- **Persona:** `case_manager` (drafts); `guardian` (reviews + signs).
- **Action:** Draft the amendment document — diff against the current IEP version. Send to parent with PWN (OBL-014) describing the proposed change + LEA's rationale. Parent reviews; if agrees, signs the amendment.
- **OBLs:** OBL-020 (amendment-without-meeting framework), OBL-014 (PWN), OBL-016/021 (language access for the PWN + signed amendment).
- **Surface:** `GAP` in `apps/web/`.
- **Edge cases:**
  - Parent doesn't respond → no consent → must convene a full ARD if LEA still wants the change.
  - Parent counter-proposes → LEA can re-draft; iteration is fine but each iteration is a new amendment text.
  - Parent signs but then revokes within a window → some districts honor a brief grace period; statute is silent.

#### M3b — Red-zone path: routed to full ARD

- **When:** Day 1.
- **Trigger:** Scope check fails (M2 red).
- **Persona:** `case_manager`.
- **Action:** Route to Journey 2 (off-cycle, but same shape). Issue 5-school-day notice. Schedule the ARD. Full ARD process applies.
- **OBLs:** OBL-007 (notice), OBL-010 (composition), Journey 2 from M3 forward.
- **Surface:** Whatever Journey 2 has.
- **Edge cases:**
  - Time-sensitive change → 5-school-day notice waiver may help; LEA still must hold the ARD.

#### M4 — LEA signs; amendment effective

- **When:** Day 3-7 (after parent signs in M3a).
- **Trigger:** Parent agreement received.
- **Persona:** `administrator` (LEA rep signs).
- **Action:** Counter-sign the amendment. IEP version increments. Audit log entries: parent-signed, LEA-signed, IEP-version-incremented.
- **OBLs:** OBL-015 (audit log), OBL-020 (amendment framework).
- **Surface:** `GAP` in `apps/web/`.
- **Edge cases:**
  - LEA decides not to counter-sign after parent has already signed → unusual; the LEA should have validated scope and intent before drafting. If it happens, PWN of the LEA's refusal.

#### M5 — Distribution and notification

- **When:** Day 5-10.
- **Trigger:** Amendment effective.
- **Persona:** `case_manager` (distributes); each `teacher` / `specialist` named in changed service lines; each ARD member of record (informed per §300.324(a)(4)(B)).
- **Action:** Distribute the amendment to:
  1. Each implementer who needs to act on the changed content (OBL-044 — pretty narrow for amendments-without-meeting).
  2. Each ARD-member-of-record from the prior annual ARD (federally required for amendment-without-meeting per §300.324(a)(4)(B) — they get *informed* of the change even if not convened).
  3. Parent (signed copy).
  4. Auditor (audit log).
- **OBLs:** OBL-044 (distribution to implementers), §300.324(a)(4)(B) inform-the-team (referenced in cross-cluster constraint CC-1), OBL-021 (language access for parent's copy).
- **Surface:** `GAP` in `apps/web/`. Legacy apps had it.
- **Edge cases:**
  - Distribution to "the team" — who is the team? The roster from the most recent annual ARD. Architecturally: the meeting roster is the source of truth, not an ad-hoc list.
  - BIP-related amendment → distribution extends to every educating teacher (OBL-028 fan-out).

#### M6 — Implementation of changed content

- **When:** Day 5-10 onward.
- **Trigger:** Amendment distributed.
- **Persona:** Each `teacher` / `specialist` per the changed service lines.
- **Action:** Implement the change "as soon as possible" (OBL-008). Service-minute logging continues against the new F/D/L spec.
- **OBLs:** OBL-008, OBL-023.
- **Surface:** Same as Journey 1 M9 and Journey 2 M8 (currently `GAP` for service-line logging in `apps/web/`).
- **Edge cases:**
  - Change wasn't communicated to a specific implementer → re-distribute; track acknowledgment.

#### M7 — Next interim-revision trigger

- **When:** Some time later.
- **Trigger:** Another OBL-024 trigger (or the annual ARD per OBL-004).
- **Persona:** `case_manager`.
- **Action:** Either re-enter Journey 3 (another amendment) OR fold the next change into the upcoming annual ARD (Journey 2).
- **OBLs:** OBL-024, OBL-004.
- **Surface:** Same as M1.

### Failure modes

1. **Red-zone change processed via amendment-without-meeting.** The single most dangerous failure in this arc. Detection: scope validator. Recovery: void the amendment, convene a full ARD, PWN the correction. FAPE-liability and procedural-integrity damage.
2. **Parent signs but isn't given the PWN.** OBL-014 requires PWN; amendment-without-meeting is not exempt. Procedural violation.
3. **Team members not informed.** §300.324(a)(4)(B) violation. Often misses because the amendment process feels "lighter" than a full ARD.
4. **Spanish-speaking parent gets the amendment in English.** OBL-021 mandatory; OBL-016 federal floor.
5. **Implementer doesn't get the changed content** → service delivered against old F/D/L. OBL-008 implementation gap.

### Surface coverage

| Milestone | apps/web/ surface | Status |
| --- | --- | --- |
| M1 change needed | none | `GAP` |
| M2 scope validation | none (validator exists in domain) | `GAP` (no UI) |
| M3a green-zone path | none | `GAP` |
| M3b red-zone path | Journey 2 shape | (Journey 2 gaps apply) |
| M4 LEA sign + version | none | `GAP` |
| M5 distribution | none | `GAP` |
| M6 implementation | none (Journey 1 M9 + Journey 2 M8 path) | `GAP` |
| M7 next trigger | re-enters M1 | — |

**Every milestone of the amendment arc is currently a surface gap in `apps/web/`.** The domain substrate (`amendmentInScope` guard, validators) is present; the UI to use it isn't. Step 2C should bundle the amendment surface as a single lift batch.

---

## Journey 4 — Discipline arc

**Trigger.** A student with an IEP is removed from class for disciplinary reasons, OR a special-circumstance event (weapon, drugs, serious bodily injury) occurs, OR a restraint event occurs. Three trigger types route through related but distinct sub-paths.

**Duration.** Path-dependent. Cumulative-removal path: months of accumulation; MDR window is 10 SD from the change-of-placement decision once threshold is crossed. Special-circumstance path: 1-45 SD (IAES placement up to 45 SD; LEA action is unilateral and immediate). Restraint path: same day for notification; ongoing for documentation review.

**Personas involved.** `administrator` (campus admin — tracks cumulative days, decides on special-circumstance placement, owns LEA discipline action); `case_manager` (alerted at T-2 to threshold; assembles MDR ARD; coordinates BIP review); `specialist` (behavior specialist — authors FBA + BIP; LSSP for related evaluations); `teacher` (reports incident; implements BIP); `guardian` (required ARD member at MDR; receives PWN of placement change; same-day notification on restraint); `auditor`.

**Branches.** **A — Cumulative-removal**: ≤10 SD → continue removal, no services required. >10 SD or pattern detected → §300.530(d) services determination → MDR ("OBL-058") → YES (FBA/BIP review, return to placement) OR NO (disciplinary action proceeds; services continue per §300.530(d)). **B — Special-circumstance**: weapon / drugs / serious bodily injury → unilateral IAES up to 45 SD ("OBL-059"); no MDR for the placement; MDR is required if LEA wants to extend beyond 45 SD as regular disciplinary action. **C — Stay-put on appeal**: parent files due-process complaint → §300.518 (general — prior placement preserved) OR §300.533 (discipline-specific — stay-put is in the IAES if one is in effect). **D — Restraint event**: parallel sub-arc with same-day parent notification and TEA-format incident report; interacts with BIP review if pattern emerges. CC-1 (BIP-in-IEP), CC-4 (MDR ≠ annual ARD), CC-6 (district calendar) all apply.

### Milestones

#### M1 — Disciplinary incident logged

- **When:** Day of incident.
- **Trigger:** Disciplinary incident occurs (suspension, in-school suspension, removal from class). For Path B: special-circumstance event. For Path D: restraint event under emergency intervention.
- **Persona:** `teacher` (often reports); `administrator` (campus admin — owns the incident record). For Path D: the staff member who performed the restraint authors the narrative.
- **Action:** Log incident with type, length (in SD), setting, antecedent if known, behavior, consequence applied, special-circumstance flag if applicable, restraint flag if applicable.
- **OBLs:** "OBL-057" (cumulative-day counter increments on this row); "OBL-061" (if restraint — same-day parent notification deadline starts ticking).
- **Surface:** `apps/web/` `/admin/discipline/new` ships admin-side incident logging (per commit 6923416). `/teacher/log/behavior` ships teacher-side observation entry (distinct from disciplinary incident — A-B-C data collection, not removal). **Gap:** restraint event documentation has no apps/web surface (legacy `/api/discipline/[id]/restraint-ack`). **Lift candidate:** `/log/behavior` case-manager view → `/case-manager/students/[id]/behavior` (lift-ready, bundled with `/fba`).
- **Edge cases:**
  - Restraint occurred but not flagged → same-day notification deadline ("OBL-061") missed silently.
  - Special-circumstance event mis-classified as ordinary discipline → IAES path not triggered when it should be.
  - Texas time-out documentation under 19 TAC §89.1053(c) has similar but distinct rules; not modeled as a separate OBL today.

#### M2 — Cumulative-day tracking + T-2 alert

- **When:** Continuous; alerts at cumulative-days = 8.
- **Trigger:** Incident logged in M1.
- **Persona:** `administrator` (campus owner of the count); `case_manager` (alerted at T-2 to prepare for possible MDR).
- **Action:** Increment cumulative-day counter per student per school year. At cumulative-days = 8 (T-2 to threshold), notify case_manager. Pattern-of-removal detection runs in parallel per §300.536 (length, total time, proximity).
- **OBLs:** "OBL-057" (10-SD threshold tracking).
- **Surface:** **GAP** in `apps/web/`. Substrate exists: `disciplineIncidents` table with `cumulativeDaysAtEvent` denormalized for query speed. No UI surfaces the count or T-2 alert. Step 2C gap; partial coverage from LIFT `/admin/due-process`.
- **Edge cases:**
  - Pattern detected before strict 10-SD count → §300.536 case-by-case determination; harder to detect mechanically.
  - Cumulative count resets at school-year boundary; multi-year pattern visible only via separate analysis.
  - Texas TEC §37.0021 layers restraint/time-out tracking on top of the federal count.

#### M3 — 10-SD threshold crossed → services determination

- **When:** Day cumulative-days crosses 10 in the school year, OR when pattern detected.
- **Trigger:** Threshold-cross OR pattern detection from M2.
- **Persona:** `administrator` (LEA decides on services determination "in consultation with the special_ed_teacher" per §300.530(d)); `case_manager` (coordinates); `special_ed_teacher` (consulted).
- **Action:** Determine the services the student will receive during disciplinary removal (so the student continues to receive FAPE). This is the change-of-placement consideration that triggers the MDR if a change-of-placement is being proposed.
- **OBLs:** "OBL-057" (services determination at threshold); OBL-014 (PWN of change-of-placement if proposed); OBL-015 (audit).
- **Surface:** **GAP** in `apps/web/` for the services-determination workflow. PWN drafting at `/case-manager/students/[id]/pwns/new` is adjacent. **Lift candidate:** `/admin/due-process`.
- **Edge cases:**
  - Services determination is not a committee decision — it's an LEA-with-consultation decision. Architecture: do NOT treat as ARD-subtype.
  - If LEA decides removal is NOT a change-of-placement (short cumulative spread, not a pattern), MDR is not triggered. High-judgment call with FAPE exposure.

#### M4 — Manifestation determination ARD scheduled

- **When:** Within 10 SD of the change-of-placement decision (hard deadline).
- **Trigger:** Change-of-placement is being proposed AND removal is more than a short period.
- **Persona:** `case_manager` (assembles roster, schedules — 5-SD notice per OBL-007 may be waived in writing for the MDR cadence per Texas practice); `administrator` (LEA signs PWN); `guardian` (required ARD member; receives PWN).
- **Action:** Schedule MDR ARD as an ARD-subtype distinct from annual ARD (CC-4). Required attendees per §300.530(e)(1): LEA, parent, relevant members of the IEP team as determined by parent + LEA. Practically: lea_rep, parent, special_ed_teacher, plus anyone with direct knowledge of the behavior or the disability. PWN attached.
- **OBLs:** "OBL-058" (10-SD MDR deadline), OBL-007 (notice; may be waived for MDR cadence), OBL-010 (composition), OBL-014 (PWN), OBL-016/021 (language access), OBL-015 (audit).
- **Surface:** ARD prep at `/case-manager/meetings/[meetingId]/prep` is adjacent (annual-style prep); MDR uses a different roster rule. **Gap:** no MDR-specific scheduling/prep surface in `apps/web/`.
- **Edge cases:**
  - 10-SD deadline measured in school days from the change-of-placement decision, NOT from the threshold-cross.
  - Parent unavailable → no MDR can convene; the 10-SD deadline still ticks. LEA must document attempts.
  - Roster question: which IEP team members count as "relevant"? Parent + LEA jointly decide. Architecture: `rosterPolicyForMdr` is distinct from `rosterPolicyForAnnual`.

#### M5 — MDR ARD convenes

- **When:** ≤10 SD from change-of-placement decision.
- **Trigger:** MDR meeting begins.
- **Persona:** MDR committee per §300.530(e)(1).
- **Action:** Apply the two-question worksheet:
  1. Was the conduct caused by, or did it have a direct and substantial relationship to, the student's disability?
  2. Was the conduct the direct result of LEA's failure to implement the IEP?
  Each question requires an independent answer + rationale. YES on either = manifestation.
- **OBLs:** "OBL-058" (the determination itself), OBL-035 (signature ≠ agreement), OBL-037 (per-attendee agree/disagree), OBL-038 (consensus, no vote), OBL-045 (re-consider special factor "behavior" given the data).
- **Surface:** `apps/web/` `/admin/discipline/manifestations/[id]/sign` ships a manifestation sign form on the admin persona (per commit 5586915). **Partial:** the sign form captures the outcome but the structured two-question worksheet + composition + agree/disagree affordance is not unified. Same ARD-record gap as Journeys 1-3.
- **Edge cases:**
  - Pre-formed conclusion ("we already know") — the worksheet must support evidence-based answers, not formulaic checkboxes.
  - LEA disagrees with parent on either question → consensus or recess (OBL-019 — but at MDR, the 10-SD deadline tightens the recess window severely).
  - Both questions independently NO (behavior unrelated to disability AND IEP was implemented) → no manifestation; disciplinary action proceeds.

#### M6a — Outcome YES (manifestation)

- **When:** At MDR close (M5).
- **Trigger:** Either question answered YES.
- **Persona:** `case_manager` (drives FBA/BIP per §300.530(f)); `specialist` (behavior specialist authors FBA + BIP technical content); ARD committee (formally approves BIP at the MDR or a follow-on ARD).
- **Action:** Per §300.530(f):
  - If no prior FBA → conduct FBA; implement BIP.
  - If prior BIP → review and modify.
  - Return student to placement absent parent + LEA agreement otherwise.
- **OBLs:** OBL-028 (BIP review + distribution; Texas extends to every educating teacher per 19 TAC §89.1075(d) — CC-1 fan-out is broader than IEP-implementer fan-out), OBL-014 (PWN of return-to-placement + BIP changes), OBL-015 (audit).
- **Surface:** **GAP** in `apps/web/`. **Lift candidate:** top-tier LIFT bundle `/fba` + `/log/behavior` (case-manager) → `/case-manager/students/[id]/fba` + `/behavior` (lift-ready). Closes OBL-028 ⚠.
- **Edge cases:**
  - BIP modification distribution must fan out to every educating teacher, not just IEP-implementers.
  - Return-to-placement is the default; "absent agreement otherwise" means parent + LEA can agree to a different placement.

#### M6b — Outcome NO (not a manifestation)

- **When:** At MDR close (M5).
- **Trigger:** Both questions answered NO.
- **Persona:** `administrator` (LEA proceeds with disciplinary action); `case_manager` (continues services determination per M3); `special_ed_teacher` (consulted on services).
- **Action:** Disciplinary action proceeds (consistent with what a non-disabled peer would receive). Services continue per §300.530(d) so the student continues to receive FAPE during the removal.
- **OBLs:** "OBL-057" (services), OBL-014 (PWN of placement change), OBL-008 (services delivered as soon as possible in new setting), OBL-015 (audit).
- **Surface:** PWN drafting shipped at `/case-manager/students/[id]/pwns/new`. **Gap:** services-determination workflow + alternate-placement service log.
- **Edge cases:**
  - Parent appeals the NO determination → due process; stay-put activates per §300.533 (discipline-specific exception — see M8).
  - Services in alternate setting must be comparable for FAPE; "what was the student supposed to get this week" answer must persist.

#### M7 — Branch B: Special-circumstance IAES (parallel path)

- **When:** Day of special-circumstance event (weapon, drugs, serious bodily injury).
- **Trigger:** Special-circumstance event under §300.530(g).
- **Persona:** `administrator` (LEA invokes — unilateral; no ARD or parent consent required for the placement); `case_manager` (sets up IAES services in coordination with ARD); ARD committee (determines the IAES itself per §300.531, but not the removal).
- **Action:** Unilateral placement in IAES up to 45 SD. PWN issued (the special-circumstance removal is a placement change per OBL-014). MDR is NOT required for the placement; MDR IS required if LEA wants to extend beyond 45 SD as regular disciplinary action. CC-4 applies.
- **OBLs:** "OBL-059" (45-SD ceiling), OBL-014 (PWN), OBL-008 (services in IAES), OBL-015.
- **Surface:** **GAP** in `apps/web/`. No IAES placement workflow surface. **Lift candidate:** `/admin/due-process` from inventory touches the cluster.
- **Edge cases:**
  - Each special-circumstance trigger is statute-defined and narrow; mis-classification = unlawful unilateral removal.
  - 45 SD is the maximum, not the default — LEA may not need the full window.
  - Stay-put exception during discipline (Branch C) interacts: if parent appeals, stay-put is in the IAES (not the prior placement).

#### M8 — Branch C: Stay-put on appeal

- **When:** Triggered by parent due-process complaint filing.
- **Trigger:** Parent files due-process complaint contesting disciplinary action.
- **Persona:** `administrator` (preserves placement); `case_manager` (continues services in stay-put placement); `auditor`.
- **Action:** General stay-put (§300.518): prior placement preserved during the hearing. Discipline-specific stay-put (§300.533): if student is in IAES at time of appeal, stay-put = IAES, NOT the prior placement.
- **OBLs:** "OBL-060" (stay-put), OBL-008 (services continue in stay-put placement), OBL-015 (stay-put-active event audited).
- **Surface:** **GAP** in `apps/web/`. **Lift candidate:** `/admin/due-process` from inventory; stay-put pill on IAES rows is a specific affordance.
- **Edge cases:**
  - Multiple due-process complaints in series → stay-put stacking; architecture must preserve `appealFiledAt` through close-out so audit can reconstruct.
  - *Honig* precedent: violation of stay-put is enjoinable.

#### M9 — Branch D: Restraint event sub-arc

- **When:** Day of restraint event.
- **Trigger:** Restraint occurs (emergency intervention under 19 TAC §89.1053).
- **Persona:** `administrator` (LEA-level documentation owner); staff member who performed the restraint (writes incident narrative); `case_manager` (loops in if student on BIP); `guardian` (same-day notification).
- **Action:** Document the restraint event with TEA-prescribed fields. Notify parent **same-day** (calendar-day, by end of day the restraint occurred — hard deadline). Submit TEA-format incident report.
- **OBLs:** "OBL-061" (restraint documentation + same-day parent notice), OBL-015 (audit), OBL-028 (BIP review if pattern emerges); cross-cut to OBL-036 if camera was installed (TEC §29.022 video surveillance).
- **Surface:** **GAP** in `apps/web/`. Legacy app shipped `/api/discipline/[id]/restraint-ack`. No apps/web restraint surface yet. Step 2C gap — not in LIFT-INVENTORY.
- **Edge cases:**
  - Same-day notification is calendar-day, not school-day. Friday restraint → notify by end of Friday, not "next school day."
  - Pattern of restraint use → BIP failure indicator; case_manager should review BIP effectiveness.
  - Camera was installed under §29.022 → restraint is on the recording; TEA or law enforcement may review.

#### M10 — Distribution and cycle close

- **When:** After M6a / M6b / M7-M9 paths complete.
- **Trigger:** Discipline workflow concludes (MDR outcome implemented; IAES placement set; restraint documented).
- **Persona:** `case_manager` (distributes any IEP/BIP changes); `administrator` (signs PWN); `guardian` (signed copy).
- **Action:** Distribute IEP/BIP changes per OBL-044 (CC-1 fan-out broader than IEP-implementer for BIP per OBL-028). PWN of changes to parent. Audit row per distribution.
- **OBLs:** OBL-044, OBL-028, OBL-014 (PWN), OBL-015, OBL-021 (Spanish if conditional).
- **Surface:** **GAP** in `apps/web/` for the distribution + acknowledgment loop. Same as Journey 1 M9 and Journey 2 M7.

### Failure modes

1. **10-SD MDR deadline missed.** Extremely common; due-process trigger; comp-ed exposure. Top-1 failure mode per matrix. Detection: deadline calculator on change-of-placement decision. Recovery: convene ASAP; document the lapse.
2. **Pattern-of-removals not detected.** §300.536 case-by-case determination. District unilaterally exceeds 10 cumulative days without triggering services or MDR procedure. Top-2 failure mode per matrix.
3. **MDR worksheet pre-formed ("we already know").** Both questions need evidence-based answers; formulaic checkboxes that route to a predetermined outcome are a procedural violation.
4. **Special-circumstance mis-classified.** IAES path not triggered when it should be, OR triggered when the event doesn't meet the narrow statutory definition (especially "serious bodily injury" under §1365(h)(3)).
5. **Same-day restraint notification missed.** "OBL-061" deadline is calendar-day, not school-day. Missed even by minutes = compliance failure.
6. **Stay-put violated during discipline appeal.** *Honig*-precedent violation; injunctive relief. Top-6 failure mode per matrix.
7. **BIP modification not fanned out to every educating teacher.** OBL-028 + 19 TAC §89.1075(d). Texas-specific extension beyond IEP-implementer fan-out is often missed.
8. **Services determination skipped post-threshold.** §300.530(d) requires LEA to continue providing FAPE in the removal setting; if skipped, FAPE liability.

### Surface coverage

| Milestone | apps/web/ surface | Status |
| --- | --- | --- |
| M1 incident logged | `/admin/discipline/new`; `/teacher/log/behavior` | shipped (restraint surface absent) |
| M2 cumulative tracking | none | `GAP` — substrate exists; UI absent |
| M3 services determination | `/case-manager/students/[id]/pwns/new` (adjacent) | `GAP` — workflow surface absent |
| M4 MDR scheduling | `/case-manager/meetings/[meetingId]/prep` (annual-style, wrong roster rule) | partial |
| M5 MDR convenes | `/admin/discipline/manifestations/[id]/sign` | partial (outcome captured; two-question worksheet + composition not unified) |
| M6a YES → FBA/BIP | none | `GAP` — top-tier LIFT bundle `/log/behavior` + `/fba` |
| M6b NO → discipline + services | `/case-manager/students/[id]/pwns/new` (partial) | `GAP` — services-in-alternate-setting workflow |
| M7 special-circumstance IAES | none | `GAP` — LIFT `/admin/due-process` adjacent |
| M8 stay-put | none | `GAP` — LIFT `/admin/due-process` |
| M9 restraint | none | `GAP` — Step 2C; not in LIFT-INVENTORY |
| M10 distribution | partial | `GAP` — distribution + ack surface (same as Journeys 1-3) |

**Eight of eleven milestones are surface gaps.** The discipline arc has the highest concentration of substrate-without-UI in the rebuild — every major OBL in this arc ("OBL-057" through "OBL-061") is a research-register gap that needs canonical-tuple extraction *and* a surface lift. Two top-tier LIFT bundles (`/log/behavior` + `/fba`; `/admin/due-process`) cover most of the cluster.

## Journey 5 — Transition arc

*Pending next iteration.*

## Journey 6 — §504 arc

*Pending next iteration.*

## Journey 7 — Records-access arc

*Pending next iteration.*

## Journey 8 — Consent-revocation arc

*Pending next iteration.*
