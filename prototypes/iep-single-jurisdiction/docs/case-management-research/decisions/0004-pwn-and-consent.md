# ADR-0004: PWN content schema + consent record shape

**Status:** adopted

## Context

Two adjacent parent-communication artifacts:

- **PWN (Prior Written Notice)** — required when LEA proposes or refuses to initiate or change identification/evaluation/placement/FAPE (34 CFR §300.503). 7 required content fields. Texas adds Spanish-translation requirement.
- **Consent** — three discrete events (initial evaluation, initial services, reevaluation) plus a revocation pathway. Each is a separate written artifact (34 CFR §300.300).

Both must be tracked as first-class artifacts with audit trail. PWN is the most-cited procedural violation in SOAH cases. Consent is the legal predicate for evaluation and services.

## Constraints (obligations)

- [OBL-014](../obligations.md) — PWN content (verified, 34 CFR §300.503(b) — 7 fields)
- [OBL-016](../obligations.md) — LEP language access (verified, §300.503(c))
- [OBL-021](../obligations.md) — Spanish-mandatory translation (verified, TEC §29.005(d))
- [OBL-048](../obligations.md) — Consent revocation handling (verified, §300.300(b)(4))

## Decision

### PWN content schema

PWN is a structured artifact with the 7 required content blocks enforced by a generator:

```typescript
type PWN = {
  id: string
  studentId: string
  issuingAgency: string
  triggerEvent: PWNTriggerEvent  // propose_initiate | propose_change | refuse_initiate | refuse_change
  triggerScope: 'identification' | 'evaluation' | 'placement' | 'fape_provision'
  // The 7 required fields per §300.503(b):
  actionDescription: string                  // "A description of the action proposed or refused"
  rationale: string                          // "Explanation of why"
  evaluationBasis: EvaluationReference[]    // "Description of each evaluation procedure, assessment, record, or report"
  proceduralSafeguardsStatement: string     // Standard text (templated)
  parentAssistanceSources: string           // Standard list of contact info
  optionsConsidered: OptionConsidered[]     // "Description of other options that the IEP Team considered and the reasons why those options were rejected"
  otherRelevantFactors: string              // "Description of other factors that are relevant"
  // Texas-specific add:
  parentLanguage: ParentLanguage             // captures whether Spanish translation generated (per TEC §29.005(d))
  // Audit:
  draftedAt: Date
  draftedBy: string
  deliveredAt: Date | null
  deliveryMethod: 'mail' | 'email' | 'portal' | 'in_person'
  acknowledgedAt: Date | null
  // Effective:
  proposedEffectiveDate: Date  // when the action takes effect after PWN
}
```

The **generator pipeline:**

1. Triggered by an ARD `recording` state (per ADR-0003) or an out-of-meeting agency action
2. Pulls structured data from the IEP version diff (`actionDescription`, `evaluationBasis`)
3. Calls a template renderer for `proceduralSafeguardsStatement` + `parentAssistanceSources` (district-configurable boilerplate)
4. Requires user input for `rationale`, `optionsConsidered`, `otherRelevantFactors`
5. Validator: **rejects send if any of the 7 fields is empty**
6. Routes through Spanish translation pipeline if `parentLanguage === 'es'` (per OBL-021)
7. Records delivery; tracks acknowledgment if portal-delivered

### Consent record shape

Consent records are typed by event:

```typescript
type ConsentEvent = {
  id: string
  studentId: string
  eventType: 'initial_evaluation' | 'initial_services' | 'reevaluation'
  // | 'medicaid_annual'  // OBL-053
  // | 'amendment_without_meeting'  // OBL-020
  consentingParty: PartyReference  // legal-party-of-student per ADR-0007
  consentedAt: Date | null
  refusedAt: Date | null
  revokedAt: Date | null         // §300.300(b)(4) revocation
  document: DocumentReference
  // Audit chain:
  pwnIssuedAt: Date              // PWN preceded this consent event per §300.300(a)
  pwnReference: string
}
```

**Revocation handling per OBL-048:**

- A revocation event is itself a consent-record entry with `revokedAt` set
- On revocation of `initial_services`:
  - Generate PWN drafted at "cessation of services" (per OSEP guidance)
  - Stop service delivery as of PWN effective date
  - Mark IEP version status as `terminated_by_parent_revocation` (not deleted; historical record preserved)
- Revocation is irreversible without a new initial-services consent

### Workflow integration

PWN and consent are coupled:

- Every consent event must be preceded by a PWN (per §300.300(a) for initial eval + similar)
- Every PWN-trigger action must produce a PWN before action takes effect
- The audit log records both as `pwn_drafted`, `pwn_sent`, `consent_requested`, `consent_granted`, `consent_revoked` domain events
- Forensic-replay verifies the ordering invariant: action cannot occur before its PWN was sent + consent obtained (where consent required)

## Alternatives considered

1. **PWN as freeform narrative document with a "send" button** — rejected. Loses 7-field validator; PWN failure is the #1 SOAH-cited procedural violation; the architecture should make this mechanical.
2. **Consent as a flag on the IEP** — rejected. Loses the multiple-event nature; loses revocation handling; loses audit chain.
3. **PWN generated post-meeting from IEP diff (chosen)** — captures the actual proposed change; reduces user-entry burden; the 7-field validator catches missing fields automatically.

## Consequences

**Enables:**

- 7-field PWN validator prevents the most-cited procedural violation
- Spanish-translation routing per parent language is mechanical, not opt-in
- Consent revocation is a first-class event with its own audit
- Cessation-of-services PWN on revocation is automatic
- Forensic-replay can detect "action without PWN" violations

**Forecloses:**

- "Just write a memo" PWN. Schema-enforced.
- "Consent is implied because the parent showed up." Not in this architecture; explicit consent event required.

**Migration cost if wrong:** moderate. PWN structure can evolve (add fields); core 7-field validator is stable per federal regulation.

## Failure modes

- **PWN sent without parent acknowledgment never confirmed.** Mitigation: deadline-calendar tracks unacknowledged PWNs; case-manager dashboard surfaces.
- **Consent revoked but service providers keep delivering.** Mitigation: revocation event triggers notification to all `MUST_BE_INFORMED_OF` parties; service-session write would reject if revocation is in effect.
- **PWN translation lag (Spanish).** Mitigation: PWN cannot transition to `delivered` until translation present for Spanish-speaking parents; for other languages, good-faith effort logged and accepted.

## References

- [synthesis/a2-federal-floor.md](../synthesis/a2-federal-floor.md) — PWN 7-field analysis
- [synthesis/obligation-interaction-map.md](../synthesis/obligation-interaction-map.md) — Family 3 (notice + consent + records access)
- [sources/federal-regulations/34-cfr-part-300-subparts-d-e.md](../sources/federal-regulations/34-cfr-part-300-subparts-d-e.md) — §300.300, §300.503 verbatim
- spec section: [case-management.md](../../../temp/texas-funcational-product/case-management.md) — C10 (PWN and consent tracking)
