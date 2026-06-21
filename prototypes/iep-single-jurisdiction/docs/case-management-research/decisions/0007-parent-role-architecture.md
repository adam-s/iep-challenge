# ADR-0007: Legal-party-of-student role architecture (parent, surrogate, adult student)

**Status:** adopted

## Context

Federal regulations establish three distinct "legal parent" states for a student:

- **Parent** (34 CFR §300.30) — biological/adoptive parent, foster parent, guardian, person acting in place of parent
- **Surrogate parent** (34 CFR §300.519) — assigned by LEA under four trigger conditions (no parent identifiable, parent not locatable, ward of state, unaccompanied homeless youth); subject to selection criteria
- **Adult student** (34 CFR §300.520) — at age of majority (18 in Texas), rights transfer to the student; agency continues to notify both child and parent

Additionally:

- Multiple legal parents may exist simultaneously (divorced parents both with rights)
- Texas supported-decision-making agreements (Tex. Estates Code Ch. 1357) provide an alternative to guardianship for adults with intellectual disability
- The case-management spec C15 specifies role-scoped access including parent

The architecture's current `GUARDIAN_OF` edge in iep-rights-graph is too simplistic; it doesn't capture role-type or temporal validity.

## Constraints (obligations)

- [OBL-018](../obligations.md) — Transfer-of-rights notice (verified, §300.320(c) + §300.520)
- [OBL-046](../obligations.md) — Surrogate parent appointment criteria (verified, §300.519)
- spec section C15 (role-scoped access)
- [AMB-008](../synthesis/ambiguity-resolution-log.md), [AMB-015](../synthesis/ambiguity-resolution-log.md)

## Decision

Generalize the "parent" entity to a **legal-party-of-student** relationship with role-type and temporal validity.

```typescript
type LegalPartyType =
  | 'biological_parent'
  | 'adoptive_parent'
  | 'foster_parent'
  | 'guardian'              // court-appointed legal guardian
  | 'person_acting_in_place_of_parent'  // grandparent caring for student, etc.
  | 'surrogate_parent'      // §300.519 LEA-appointed
  | 'self'                  // adult student per §300.520

type LegalPartyEdge = {
  studentId: string
  partyPersonId: string
  partyType: LegalPartyType
  effectiveFrom: Date
  effectiveTo: Date | null  // null = currently active

  // For surrogate parent:
  surrogateAppointment?: {
    triggerCondition: 'no_parent_identifiable' | 'parent_not_locatable' | 'ward_of_state' | 'unaccompanied_homeless_youth'
    selectionCriteriaMet: {
      notLeaEmployee: boolean
      noConflictOfInterest: boolean
      knowledgeAndSkills: boolean
    }
    appointedAt: Date
    appointedBy: string  // LEA representative
  }

  // For adult student:
  adultStudentTransition?: {
    rightsTransferredAt: Date  // typically student's 18th birthday
    noticeProvidedToBothAt: Date  // §300.520 requires notifying both
    supportedDecisionMakingAgreementId?: string  // Tex. Estates Code Ch. 1357
  }
}
```

**ReBAC implementation** (extending existing iep-rights-graph patterns):

Replace `GUARDIAN_OF` edge with `IS_LEGAL_PARTY_FOR` edge typed by `partyType`. The persona/visibility derivation reads the edge:

- `biological_parent` / `adoptive_parent` / `foster_parent` / `guardian` / `person_acting_in_place_of_parent` → "parent" persona access
- `surrogate_parent` → "parent" persona access PLUS validation that selection criteria hold
- `self` (adult student) → "parent" persona access, with parent also receiving notices per §300.520

Multiple legal parties per student are supported by multiple edges with overlapping effective windows.

**Lifecycle transitions:**

```text
student record created
    └─ initial legal-party edges from referral source
       ├─ biological/adoptive parent default
       └─ if no parent identifiable → surrogate parent appointment workflow

student turns 17 (one year before majority)
    └─ trigger: transfer-of-rights notice in IEP (OBL-018)
       └─ no state change yet; notice only

student turns 18 (Texas age of majority)
    └─ create new edge: self as legal party
    └─ existing parent edges effectiveTo = null (continue) OR set to majority date if state requires
    └─ check for supported-decision-making agreement → if present, retain parent edge with limited scope

parent revokes consent or no longer involved
    └─ effectiveTo set on that edge
    └─ new edges may be added (e.g., second parent takes lead)
```

**Surrogate parent assignment workflow:**

1. Trigger detected (no parent identifiable / not locatable / ward of state / unaccompanied homeless youth)
2. LEA identifies candidate
3. Selection criteria verified (not LEA employee, no conflict, knowledge/skills) — system-enforced
4. Surrogate appointed; edge created
5. Surrogate functions as legal party for all IEP/IDEA decisions

## Alternatives considered

1. **Keep simple `parent` table with optional `is_surrogate` flag** — rejected. Loses adult-student state; loses multi-parent support; loses temporal validity.
2. **Use FERPA "eligible student" concept and replace parent at age 18** — rejected. IDEA §300.520 requires notifying both even after rights transfer; replacement loses parent edge.
3. **Generalize to legal-party with type discriminator + temporal validity (chosen)** — captures all cases; ReBAC-clean; supports multi-parent.

## Consequences

**Enables:**

- Surrogate parent with full selection-criteria audit
- Adult student becoming legal party while parent retains notification
- Multi-parent households (divorced parents, both with rights)
- Temporal record: who was legal party at the time of a past ARD
- Supported-decision-making agreement integration (Texas-specific via AMB-015)

**Forecloses:**

- "parent" as a single nullable column on student. Must use the edge.
- Assuming parent permission == any-parent's permission. May need to verify a specific edge.

**Migration cost if wrong:** moderate. The existing `GUARDIAN_OF` edge needs renaming + type qualifier; data migration required to backfill `partyType`.

## Failure modes

- **Multi-parent disagreement (one consents, one refuses).** Mitigation: per Texas Family Code, the architecture surfaces both responses but does not auto-resolve; manual review by case manager. Logged as AMB-008 still defer-to-legal-review.
- **Surrogate selection criteria not met but appointment made anyway.** Mitigation: criteria validators are required at appointment time; appointment rejected without all three.
- **Adult student wants to revoke parent's continued notification.** Mitigation: §300.520 requires notifying both; cannot revoke this. Document the operating reality in the UI.

## References

- [sources/federal-regulations/34-cfr-part-300-subparts-d-e.md](../sources/federal-regulations/34-cfr-part-300-subparts-d-e.md) — §300.30, §300.519, §300.520
- [synthesis/obligation-interaction-map.md](../synthesis/obligation-interaction-map.md) — Family 4 (transition)
- spec section: [case-management.md](../../../temp/texas-funcational-product/case-management.md) — C15 (role-scoped access)
- existing app: [prototypes/iep-case-management/src/db/schema/graph.ts](../../../prototypes/iep-case-management/src/db/schema/graph.ts) — `GUARDIAN_OF` edge to replace
