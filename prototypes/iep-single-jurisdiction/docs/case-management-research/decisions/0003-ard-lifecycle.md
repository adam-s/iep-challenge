# ADR-0003: ARD lifecycle as an xstate machine with subtypes (annual, amendment-without-meeting, manifestation determination)

**Status:** adopted

## Context

ARD ("Admission, Review, and Dismissal" — the Texas IEP team meeting) is not one workflow. The research surfaced multiple ARD-subtypes that share scaffolding but have distinct guards, deadlines, and artifacts:

- **Annual ARD** (every 365 days)
- **Amendment-without-meeting** (federal §300.324(a)(4) + Texas §89.1050(d) scope constraints)
- **Manifestation-determination ARD** (10-school-day deadline; discipline-triggered)
- **Initial post-FIE ARD** (30 calendar days after FIE)
- **Transition ARD** (age-14 / age-16 / age-17 specific content gates)
- **Exit / dismissal ARD** (graduation procedure under 19 TAC §89.1070)

Plus the Texas-specific procedural rule: when an ARD cannot reach consensus, it must recess for at least 10 school days (TEC §29.005(b) "majority vote may not be used" + 19 TAC §89.1050). No federal analog.

## Constraints (obligations)

- [OBL-002](../obligations.md) — Post-FIE ARD 30 days
- [OBL-004](../obligations.md) — Annual ARD
- [OBL-007](../obligations.md) — 5-school-day notice
- [OBL-010](../obligations.md) — ARD composition
- [OBL-013](../obligations.md) — Age-14 transition
- [OBL-019](../obligations.md) — 10-school-day recess
- [OBL-020](../obligations.md) — Amendment-without-meeting scope
- [OBL-037](../obligations.md) — Per-attendee signature + agree/disagree
- [OBL-038](../obligations.md) — No majority vote
- [OBL-049](../obligations.md) — Excusal procedure (curriculum-area-discussed vs not)
- [OBL-058](../obligations.md) — Manifestation determination 10 school days

## Decision

Implement the ARD lifecycle as an **xstate v5 machine** following the pattern in [prototypes/iep-case-management/src/lib/machines/progress-report.ts](../../../prototypes/iep-case-management/src/lib/machines/progress-report.ts). The machine has a `subtype` context discriminator that gates which transitions and guards apply.

```text
ard-lifecycle (per ARD instance, per student)
├─ proposed
│   └─ on(SCHEDULE) → notice_pending
├─ notice_pending
│   ├─ guard: 5-school-day window per OBL-007 (Texas) or parent-waiver
│   └─ on(NOTICE_SENT) → awaiting_meeting
├─ awaiting_meeting
│   ├─ on(EXCUSAL_REQUESTED) → excusal_review
│   │   ├─ guard: subtype-specific composition rules (OBL-010, OBL-049)
│   │   └─ on(EXCUSAL_GRANTED) → awaiting_meeting
│   └─ on(MEETING_CONVENED) → in_meeting
├─ in_meeting
│   ├─ subtype-specific guards run:
│   │   - annual: review goals (OBL-004 + OBL-068 Endrew F.)
│   │   - manifestation: 10-day deadline (OBL-058)
│   │   - transition: age-14/16/17 content required (OBL-013, OBL-031, OBL-018, OBL-070)
│   ├─ on(CONSENSUS_REACHED) → recording
│   └─ on(NO_CONSENSUS) → recess [Texas-only branch]
├─ recess [Texas]
│   ├─ duration: ≥10 school days per OBL-019
│   └─ on(RECONVENE) → in_meeting
├─ recording
│   ├─ guard: every attendee has signature + agree/disagree per OBL-037
│   ├─ guard: no majority vote per OBL-038
│   ├─ guard: special factors considered per OBL-045
│   └─ on(SIGNED) → finalized
├─ finalized
│   ├─ artifact: ARD record + IEP version
│   ├─ trigger: PWN draft if changes proposed (cross-machine, ADR-0004)
│   └─ trigger: distribution to implementers per OBL-044
└─ amendment_without_meeting [parallel subtype]
    ├─ guard: scope allowed per OBL-020 (NOT eligibility, placement, MDR, annual)
    ├─ on(AGREEMENT) → written_document
    └─ on(DOCUMENT_SIGNED) → finalized [inform full team]
```

**Subtype guards** check per-subtype required content at convene-time:

```typescript
// in transitions, before allowing CONSENSUS_REACHED
guard: (ctx) => {
  if (ctx.subtype === 'manifestation_determination') {
    return ctx.deadlineDate &&
           daysBetween(ctx.placementChangeDate, now()) <= 10
  }
  if (ctx.subtype === 'transition') {
    return ctx.studentAge >= 14
      ? hasAllTexasTransitionIssuesConsidered(ctx)  // OBL-013, OBL-030
      : true
  }
  if (ctx.subtype === 'transition' && ctx.studentAge >= 16) {
    return hasIndicator13Components(ctx)  // OBL-070 8-component check
  }
  // ... etc per subtype
}
```

**Domain events are recorded** mirroring progress-report.ts:

- `ard.proposed`
- `ard.scheduled`
- `ard.notice_sent`
- `ard.excusal_requested|granted`
- `ard.convened`
- `ard.consensus_reached`
- `ard.no_consensus`
- `ard.recess_started|ended`
- `ard.signed`
- `ard.finalized`
- `ard.amendment_without_meeting_initiated|signed`

The forensic-replay script extends to walk all `ard.*` events through this machine; any event that doesn't match a legal transition is flagged (data integrity check + tamper detection).

## Alternatives considered

1. **One state machine per subtype** — rejected. Lots of duplicated state structure; subtypes share most transitions.
2. **No state machine; flag-based status field** — rejected. Loses the ability to enforce ordering (e.g., cannot mark finalized without all attendee signatures + agree/disagree). Loses forensic-replay capability.
3. **Single machine with subtype discriminator (chosen)** — shared scaffolding; subtype-specific guards. Matches the progress-report.ts pattern. Replayable.

## Consequences

**Enables:**

- Forensic-replay of ARD lifecycle events; tamper detection
- Subtype-specific compliance enforcement at convene-time
- 10-school-day recess as a real state (not a flag)
- Amendment-without-meeting as a parallel subtype with scope validator

**Forecloses:**

- "Just write the IEP, sign it, done" workflow. Every ARD has a state lifecycle.
- Implicit subtypes (e.g., a manifestation-determination ARD that pretends to be an annual). Must declare subtype on schedule.

**Migration cost if wrong:** low. Machine is one file; state representation is the domain events table (the source of truth).

## Failure modes

- **Subtype declared incorrectly.** Mitigation: subtype is a controlled enum; UI requires explicit selection at schedule time.
- **Recess "forgotten" — ARD never reconvenes.** Mitigation: deadline-calendar tracks active recesses; case-manager dashboard surfaces.
- **Amendment-without-meeting used inappropriately.** Mitigation: scope-validator runs at agreement time; rejects on excluded fields (eligibility, placement, MDR, annual).
- **Texas-specific recess in non-Texas tenants.** Mitigation: tenant-config flag enables/disables Texas-specific transitions; multi-state ready.

## References

- [synthesis/obligation-interaction-map.md](../synthesis/obligation-interaction-map.md) — Family 2 (ARD lifecycle)
- [synthesis/a1-texas-iep-spine.md](../synthesis/a1-texas-iep-spine.md) — 10-school-day recess mechanics
- existing app machine: [prototypes/iep-case-management/src/lib/machines/progress-report.ts](../../../prototypes/iep-case-management/src/lib/machines/progress-report.ts)
- spec section: [case-management.md](../../../temp/texas-funcational-product/case-management.md) — C9 ARD prep packet, C10 PWN, C13 ARD terminology
