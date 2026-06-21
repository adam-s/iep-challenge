# ADR-0005: Discipline state machine (cumulative-day tracking + manifestation determination + IAES + stay-put)

**Status:** adopted

## Context

Discipline of students with disabilities is the highest-leverage architectural surface that the case-management spec does not enumerate explicitly. The Phase A.4 research showed:

- 10-cumulative-school-day removal threshold + services-from-day-11 (§300.530(b)–(c))
- Pattern-of-removals = change of placement (§300.530(d))
- Manifestation determination within 10 school days of placement change (§300.530(e))
- 45-school-day IAES for special circumstances — weapons, drugs, serious bodily injury (§300.530(g))
- Stay-put in IAES during appeals (§300.533 + Honig v. Doe)
- Texas restraint reporting (19 TAC §89.1053)
- Pre-eligibility protections (§300.534)

This is non-negotiable per the Plan agent's stress-test (Risk R3). Districts make discipline procedural errors; the resulting due-process complaints + OCR resolution agreements are expensive.

## Constraints (obligations)

- [OBL-028](../obligations.md) — BIP part of IEP
- [OBL-057](../obligations.md) — 10-school-day removal threshold (verified)
- [OBL-058](../obligations.md) — Manifestation determination 10 school days (verified)
- [OBL-059](../obligations.md) — 45-school-day IAES (verified)
- [OBL-060](../obligations.md) — Stay-put during appeals (verified, Honig)
- [OBL-061](../obligations.md) — Restraint event documentation + parent notice (**verified-against-primary**, 19 TAC §89.1053(e) — TWO required notifications: verbal good-faith effort same day per (e)(2); written within one school day per (e)(3); plus 11 required documentation items at (e)(5))
- [OBL-062](../obligations.md) — Pre-eligibility protections (verified, §300.534)
- [AMB-019](../synthesis/ambiguity-resolution-log.md), [AMB-020](../synthesis/ambiguity-resolution-log.md), [AMB-021](../synthesis/ambiguity-resolution-log.md)

## Decision

Implement the discipline lifecycle as an **xstate v5 machine, distinct from the ARD machine** (ADR-0003) but interlocking. The manifestation-determination ARD is the subtype-coupling point.

```text
discipline (per student, per school year — context preserves cumulative state)
├─ context: {
│     cumulativeRemovalDays: number
│     removalPattern: PatternRecord[]
│     suspectedDisability: boolean      // for pre-eligibility (OBL-062)
│     iaesActive: boolean
│     stayPutInIaes: boolean
│   }
├─ regular_placement
│   ├─ on(REMOVAL_INCIDENT) →
│   │   guard: incrementCumulative; check pattern
│   │   - if cumulativeDays + thisIncident ≤ 10 AND no pattern → continue regular_placement
│   │   - if cumulativeDays + thisIncident > 10 → tracking_with_services
│   │   - if pattern detected → tracking_with_services + flag change_of_placement_consideration
│   │   - if special_circumstances (weapon/drugs/SBI) → iaes_placement
│   └─ on(RESTRAINT_EVENT) → restraint_recorded [parallel branch]
├─ tracking_with_services
│   ├─ services required from day 11 per §300.530(c)
│   ├─ trigger: schedule manifestation_determination_ard (subtype on ADR-0003)
│   └─ on(MANIFESTATION_HELD) →
│       - if YES_manifestation: review_or_create_fba_bip → return_to_placement
│       - if NO_manifestation: disciplinary_action + services_continue
├─ iaes_placement
│   ├─ max duration: 45 school days per OBL-059
│   ├─ services continue per §300.530(d)
│   ├─ on(APPEAL_FILED) → stay_put_in_iaes
│   └─ on(IAES_END) → reentry_decision
├─ stay_put_in_iaes [Honig + §300.533]
│   ├─ continues until: hearing officer decision OR §300.530(c)/(g) expiration
│   └─ on(DECISION) → resolved_placement
└─ restraint_recorded
    ├─ artifact: 19 TAC §89.1053 incident report
    ├─ trigger: same-day parent notification per OBL-061
    └─ on(REPORT_FILED) → regular_placement
```

**Pre-eligibility branch (§300.534, OBL-062):**

When a student without IEP is disciplined AND the LEA had "knowledge of disability" (parent written request, parent expressed concern, teacher/staff documented concern about behavior), the discipline machine treats the student as if IDEA-eligible. Detection triggers:

- Parent written request for evaluation
- Parent documented concern about behavior to special-ed director
- Teacher/staff documented concern about behavior to special-ed director
- Educator-documented suspicion of disability

Architecture: a `suspectedDisability` flag at the student level; set by any of the above events. Discipline machine reads this flag and applies §§300.530 protections.

**Cumulative-day counter:**

```typescript
type RemovalIncident = {
  date: Date
  durationDays: number  // school days
  reason: string
  similarBehavior?: boolean  // pattern detection input
  similarCircumstances?: boolean
  proximityToOthers?: 'within_30_days' | 'within_90_days' | 'longer'
}

// per-student per-school-year aggregate:
type CumulativeRemovalState = {
  studentId: string
  schoolYear: string
  incidents: RemovalIncident[]
  cumulativeDays: number
  patternFlagged: boolean
  patternReviewStatus: 'auto_flagged' | 'manually_reviewed' | 'not_a_pattern' | 'change_of_placement'
}
```

**Pattern detection** (per §300.530(d)) flags but does not decide:

- Cumulative days > 10
- Multiple incidents in proximity (within 30 days)
- Similar behavior across incidents
- Similar circumstances

The flag surfaces to the case manager + ARD; the ARD makes the determination of whether it IS a pattern. The system does not auto-conclude.

**Restraint reporting (parallel branch, OBL-061):**

Each restraint event:

1. Same-day parent notification (deadline-calendar entry: today)
2. TEA-format incident report (artifact)
3. TEA monitoring submission (per district policy)
4. Optional cross-reference to §29.022 video record if camera installed

## Alternatives considered

1. **Discipline tracked as IEP-amendments only** — rejected. Loses cumulative-day arithmetic; loses pattern detection; loses stay-put state.
2. **One state machine combining ARD + discipline** — rejected. Discipline has its own cadence (event-driven) distinct from ARD (scheduled). Combining creates a complex machine that's harder to validate.
3. **Separate discipline xstate machine that triggers ARD subtypes (chosen)** — clean separation of concerns; manifestation-determination ARD invoked by discipline machine; forensic-replay can validate both independently.

## Consequences

**Enables:**

- Cumulative-day enforcement: services-from-day-11 cannot be missed
- Pattern detection as flag (not auto-conclude); ARD makes determination
- Stay-put state representation; Honig violations detectable
- Pre-eligibility protection: students without IEP but with suspected disability protected
- Restraint reporting as a structured artifact with same-day notification deadline
- Forensic-replay over discipline events

**Forecloses:**

- Discipline as a free-form note field. Schema-enforced lifecycle.
- IEP-amendments as the only mechanism for discipline records.

**Migration cost if wrong:** moderate. The xstate machine is one file; state representation is domain events.

## Failure modes

- **Pattern not detected because incidents span school-year boundary.** Mitigation: cumulative counter resets per school year (per federal regulation); cross-year patterns may exist but are not the federal §300.530(d) test.
- **Manifestation determination overdue.** Mitigation: deadline-calendar tracks; alert before day 10.
- **Stay-put violated because system "completes" IAES placement on expected end date during pending appeal.** Mitigation: stay-put flag overrides IAES expiration; only hearing decision or §300.530 expiration ends stay-put.
- **Pre-eligibility flag false-positive (over-protective).** Mitigation: explicit set required; not auto-inferred from soft signals.

## References

- [sources/federal-regulations/discipline.md](../sources/federal-regulations/discipline.md) — primary source analysis
- [synthesis/obligation-interaction-map.md](../synthesis/obligation-interaction-map.md) — Family 5 (discipline)
- spec gap: case-management.md does not explicitly enumerate discipline — this ADR fills the gap
