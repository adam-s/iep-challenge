# ADR-0006: Eligibility-type discriminator + §504-only architecture

**Status:** adopted

## Context

The case-management spec C14 specifies §504-only students share the caseload with IDEA-eligible students but have a different procedural surface. Phase A.5 research confirmed: §504 has separate evaluation (§104.35), separate placement procedure (§104.35(c)), separate periodic-reevaluation cadence (§104.35(d)), separate procedural safeguards (§104.36). The architecture must route every workflow based on a student's eligibility-type.

## Constraints (obligations)

- [OBL-046](../obligations.md) — Surrogate parent appointment (verified, §300.519)
- [OBL-062](../obligations.md) — Pre-eligibility protections (verified, §300.534)
- [OBL-063](../obligations.md) — §504 evaluation (verified, §104.35(a), (b))
- [OBL-064](../obligations.md) — §504 placement decision by group (verified, §104.35(c))
- [OBL-065](../obligations.md) — §504 periodic reevaluation (verified, §104.35(d))
- [OBL-066](../obligations.md) — §504 procedural safeguards (verified, §104.36)
- [OBL-067](../obligations.md) — §504 annual plan review (district practice; not federal)
- spec section C14

## Decision

The student entity carries an **eligibility-type** discriminator with four states:

```typescript
type EligibilityType =
  | 'idea'                              // IDEA-eligible; has IEP; full Subpart D + E protections
  | 'section_504'                       // 504-only; has 504 plan; §104 procedures
  | 'section_504_dual_with_idea'        // IDEA-eligible students are also §504-eligible; accommodations live in IEP, not separate plan
  | 'child_find_in_progress'            // referred but not yet evaluated; pre-eligibility protections per §300.534
```

**Routing implications:**

| Workflow | `idea` | `section_504` | `section_504_dual` | `child_find_in_progress` |
| --- | --- | --- | --- | --- |
| Eval timeline | FIIE 45 school days (OBL-001) | §104.35 reasonable time | (same as idea) | pre-eligibility protections via §300.534 |
| Plan artifact | IEP | §504 plan | IEP only | none yet |
| Annual review | annual ARD (OBL-004) | annual §504 review (OBL-067, district) | annual ARD | n/a |
| Reevaluation | triennial REED (OBL-006) | §104.35(d) periodic (default 3yr) | triennial REED | n/a |
| PWN | §300.503 (OBL-014) | §104.36 procedural safeguards notice | §300.503 | §300.503 if action taken |
| Discipline | full §§300.530–537 | §104 procedural safeguards | full §§300.530–537 | §300.534 pre-eligibility protections |
| Records access | §300.613 (45 days + before meeting) | §99.10 (45 days) | §300.613 | §99.10 |

**Eligibility-type lifecycle:**

```text
child_find_in_progress
    ├─ on(IDEA_ELIGIBLE) → idea (auto-dual with §504 → section_504_dual_with_idea)
    ├─ on(SECTION_504_ELIGIBLE_NOT_IDEA) → section_504
    └─ on(NOT_ELIGIBLE) → exit_caseload

idea | section_504 | section_504_dual_with_idea
    └─ on(REEVALUATION_RESULT) → (may transition between types)

any state
    └─ on(PARENT_REVOKES_IDEA_CONSENT) → section_504 (if 504-eligible) | exit_caseload
```

**Schema additions:**

```sql
ALTER TABLE students ADD COLUMN eligibility_type eligibility_type_enum NOT NULL DEFAULT 'child_find_in_progress';
ALTER TABLE students ADD COLUMN suspected_disability_flag BOOLEAN DEFAULT FALSE;
ALTER TABLE students ADD COLUMN suspected_disability_evidence JSONB; -- references to triggering events (parent request, teacher concern, etc.)

CREATE TABLE section_504_plans (
    id UUID PRIMARY KEY,
    tenant_id UUID,
    student_id UUID,
    handicap_basis TEXT,             -- §104.3 "handicapped person"
    major_life_activity_limited TEXT,
    accommodations JSONB,            -- list of accommodation records
    placement_decision_committee UUID[],  -- person references
    effective_at TIMESTAMP,
    next_periodic_review_at TIMESTAMP,    -- default + 3 years per district policy
    annual_review_at TIMESTAMP,           -- per district practice
    -- audit
    created_at TIMESTAMP,
    created_by UUID
);
```

**Caseload view** displays both populations with eligibility-type chip; case-manager dashboard surfaces both timelines. §504-only students do not get IDEA-specific forms (FIIE artifact, IDEA PWN); §504-dual-with-IDEA students get IEP only (no separate §504 plan).

## Alternatives considered

1. **Separate apps for §504 vs IDEA** — rejected. C14 requires shared caseload; SPED teachers carry both populations; separate apps means parallel logins and double data entry.
2. **Treat §504 as a sub-case of IEP (no separate plan)** — rejected. §504 procedural protections + plan structure differ; §504-only students don't need IEP goals.
3. **Eligibility-type as student-attribute discriminator (chosen)** — single caseload, routed workflows, clean schema. Matches spec C14.

## Consequences

**Enables:**

- Caseload includes both IDEA and §504 students with appropriate workflows for each
- Suspected-disability flag enables pre-eligibility protections (§300.534, OBL-062)
- Discipline machine reads eligibility-type to determine §504 vs IDEA discipline path
- Records-access workflow routes to §300.613 (IDEA) or §99.10 (FERPA for §504-only)

**Forecloses:**

- Assuming every caseload student has an IEP. Schema must permit §504-only students with no IEP.
- "IEP team" naming everywhere. Some surfaces serve §504 committees instead.

**Migration cost if wrong:** low. Eligibility-type is a column; the §504-plan table is independent.

## Failure modes

- **§504-only student accidentally given IDEA forms.** Mitigation: form-generation pipeline reads eligibility-type at top; rejects mismatched form.
- **§504-dual with IDEA confused as §504-only.** Mitigation: discriminator is explicit; dual state captures the difference.
- **Pre-eligibility (child-find-in-progress) student missing §300.534 protections.** Mitigation: discipline machine reads `suspected_disability_flag` independently.

## References

- [sources/section-504/34-cfr-part-104-and-texas-guidance.md](../sources/section-504/34-cfr-part-104-and-texas-guidance.md)
- [synthesis/obligation-interaction-map.md](../synthesis/obligation-interaction-map.md) — Family 7 (§504 parallel) + Constraint 5 (504-only attendance)
- spec section: [case-management.md](../../../temp/texas-funcational-product/case-management.md) — C14
