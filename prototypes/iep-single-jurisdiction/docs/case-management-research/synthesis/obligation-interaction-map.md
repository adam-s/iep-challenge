# Obligation Interaction Map — Phase A Consolidation

## Purpose

The obligation catalog now has 67 tuples across 5 clusters (A.1 Texas IEP spine, A.2 federal procedural floor, A.3 FERPA + ADA II, A.4 discipline, A.5 §504). Many obligations interact: one obligation triggers a workflow that produces an artifact, which feeds another obligation's compliance check. Cross-obligation ADRs depend on understanding these interactions.

This document catalogs the interactions across clusters that are load-bearing for architecture decisions.

## Interaction families

### Family 1: Initial evaluation → eligibility → IEP development

```text
Referral / Child Find (§300.301, §104.32 [504])
    ├─→ Consent for initial evaluation (§300.300(a), OBL-048)
    ├─→ FIIE within 45 school days (TEC §29.004, OBL-001)
    │     └─→ Absence extension (§29.004(a)(1))
    │     └─→ Summer rollover (§29.004(a-1), OBL-003)
    └─→ Evaluation report
          └─→ Eligibility determination (§300.306, TEC §29.003)
                ├─→ ELIGIBLE (IDEA)
                │     └─→ Consent for initial services (§300.300(b))
                │           └─→ Post-FIE ARD within 30 days (§300.323(c), OBL-002)
                │                 └─→ IEP development (§300.320, §29.005, OBL-011, OBL-037, OBL-038)
                │                       ├─→ Special factors consideration (§300.324(a)(2), OBL-045)
                │                       └─→ Implementation as soon as possible (§300.323(c)(2), OBL-008)
                │                             └─→ Distribution to implementers (§300.323(d), OBL-044)
                └─→ NOT ELIGIBLE IDEA but may qualify §504
                      └─→ §504 evaluation (§104.35, OBL-063)
                            └─→ §504 plan + placement decision (§104.35(c), OBL-064)
```

**Architectural implication:** the workflow has two branch points (IDEA vs §504; eligible vs not). The system must handle both branches as first-class paths.

### Family 2: ARD lifecycle (annual + amendment + manifestation determination)

```text
IEP in effect
    ├─→ Annual ARD by 365 days (§300.324(b)(1), OBL-004)
    │     ├─→ 5-school-day notice (19 TAC §89.1045, OBL-007)
    │     ├─→ ARD composition (§300.321, TEC §29.005(a), OBL-010)
    │     │     └─→ Excusal procedure (§300.321(e), OBL-049)
    │     ├─→ Convened
    │     ├─→ Consensus / No-consensus
    │     │     └─→ No-consensus → 10-school-day recess (19 TAC §89.1050, OBL-019)
    │     ├─→ Per-attendee signature + agree/disagree (TEC §29.005(b), OBL-037)
    │     ├─→ Special factors consideration (§300.324(a)(2), OBL-045)
    │     └─→ Updated IEP → PWN if changes (§300.503, OBL-014)
    │
    ├─→ Amendment without meeting (§300.324(a)(4), OBL-020)
    │     ├─→ Scope-validator (19 TAC §89.1050(d): cannot change eligibility / placement / MDR / annual)
    │     └─→ Written document → inform full team
    │
    └─→ Manifestation determination (§300.530(e), OBL-058)
          ├─→ Triggered by: 10-cumulative-day removal threshold (OBL-057) OR pattern OR special circumstances (OBL-059)
          ├─→ 10-school-day deadline
          ├─→ ARD-subtype (same composition rules)
          └─→ YES → FBA/BIP review + return to placement
             NO → disciplinary action + services continue
```

**Architectural implication:** ARD is not one workflow — it is a family of ARD-subtypes (annual, amendment-without-meeting, manifestation-determination, transition-planning, dismissal). The state machine has shared scaffolding but subtype-specific guards.

### Family 3: Notice + consent + records access (the parent-communication spine)

```text
Any proposal/refusal regarding identification/evaluation/placement/FAPE
    └─→ PWN (§300.503, OBL-014)
          ├─→ 7-field content (§300.503(b))
          ├─→ Language requirements (§300.503(c), OBL-016)
          │     └─→ Texas: Spanish-mandatory (TEC §29.005(d), OBL-021)
          └─→ Delivered "reasonable time before"
                └─→ Texas: 5 school days for ARD (OBL-007)

Records access request
    └─→ §300.613 (OBL-047): 45 days OR before any meeting, whichever sooner
    └─→ §99.10 (FERPA, OBL-055): 45 days
    └─→ For IDEA-eligible students: §300.613 controls (operationally stricter)

Disclosure to outside party
    └─→ §99.32 disclosure log (OBL-015)
          ├─→ Fields: party + legitimate interest + date + (emergency) articulable threat
          ├─→ Retention: lifetime of underlying record
          ├─→ Parent inspection right (§99.32(c))
          └─→ EXCEPTION: school-officials-with-legitimate-educational-interest exempt (§99.32(d), OBL-056)
```

**Architectural implication:** PWN, records access, and disclosure log are three distinct artifacts that must operate independently but reference the same underlying student-record. The architecture's audit log is the substrate for disclosure-log materialization.

### Family 4: Transition (age 14 Texas → 16 federal → 17 transfer-of-rights notice → 18 transfer)

```text
Student turns 14
    ├─→ Texas: transition planning must begin (TEC §29.0111, OBL-013)
    │     └─→ 10 (or 9?) transition issues considered (TEC §29.011(a), OBL-030, AMB-009)
    │     └─→ Annual review of issues (TEC §29.011(a-1))
    │     └─→ District transition designee coordinates with HHSC/TWC/DSHS/DFPS (OBL-039)

Student turns 16
    └─→ Federal: postsecondary goals required (§300.320(b), OBL-031)
          └─→ Education/training + Employment + (Independent living if appropriate)

Student turns 17
    └─→ Transfer-of-rights notice in IEP (§300.320(c), OBL-018)
          └─→ Must inform student rights will transfer at age of majority

Student turns 18 (Texas age of majority)
    └─→ Rights transfer (§300.520)
          ├─→ Student becomes "adult student" — legal-party for IEP
          ├─→ Notice continues to both child and parent (§300.520)
          └─→ Special case: supported decision-making agreement under Tex. Estates Code Ch. 1357 (AMB-015)
```

**Architectural implication:** age-based triggers cascade. The legal-party-of-student relationship changes over time. The parent role must be modeled as a temporal relationship (effective from / to dates), not a static attribute.

### Family 5: Discipline (with cross-cuts to IEP, BIP, and stay-put)

```text
Disciplinary removal incident
    └─→ Tracking-cumulative-days counter (per student per school year, OBL-057)
          ├─→ ≤ 10 days cumulative → may continue removal; no services required
          ├─→ > 10 days OR pattern detected → SERVICES required (§300.530(c))
          │     └─→ Change-of-placement consideration → manifestation determination (OBL-058)
          │           ├─→ 10-school-day deadline
          │           ├─→ ARD-subtype
          │           ├─→ YES → FBA/BIP review (OBL-028) + return to placement
          │           └─→ NO → disciplinary action proceeds + services continue
          └─→ Special circumstances (weapon/drugs/serious bodily injury) → IAES up to 45 days (OBL-059)
                └─→ NO manifestation determination required for placement
                └─→ Appeal filed → STAY-PUT in IAES (OBL-060)
```

**Architectural implication:** the discipline state machine is xstate-shaped, distinct from but interlocking with the ARD lifecycle. Manifestation determination is an ARD-subtype; FBA/BIP are IEP-embedded artifacts.

### Family 6: Restraint event (Texas-specific)

```text
Restraint event occurs
    └─→ 19 TAC §89.1053 (OBL-061)
          ├─→ Same-day parent notification
          ├─→ TEA-format incident report
          ├─→ Subject to TEA monitoring
          └─→ Cross-cut: TEC §29.022 video surveillance request right (OBL-036)
                └─→ If parent requested camera, the restraint event is recorded
```

**Architectural implication:** restraint is a structured write-path event with same-day-notification deadline + standardized reporting fields.

### Family 7: §504 — parallel but distinct from IDEA

```text
Student suspected of disability
    ├─→ IDEA path → FIIE → eligibility → IEP (Family 1)
    └─→ §504 path → §104.35 evaluation → §504 plan
          ├─→ Annual review (district practice, OBL-067)
          ├─→ Periodic reevaluation (§104.35(d), OBL-065)
          ├─→ Procedural safeguards (§104.36, OBL-066)
          └─→ Dispute → impartial hearing (district-level; NOT SOAH)

IDEA-eligible student
    └─→ §504-eligible by virtue of disability (dual)
          └─→ Accommodations live in IEP, not separate §504 plan
```

**Architectural implication:** eligibility_type field at student entity with 4 states (idea / section_504 / section_504_dual_with_idea / child_find_in_progress) routes the system to the correct workflow set.

### Family 8: Records-access dual-constraint

```text
Parent records request
    ├─→ FERPA §99.10 (OBL-055): 45 calendar days from request
    └─→ IDEA §300.613 (OBL-047): 45 days OR before any meeting (whichever sooner)
          └─→ For IDEA-eligible students: IDEA controls
          └─→ For §504-only students: FERPA controls
          └─→ Pre-meeting trigger: detect upcoming ARD/eligibility-meeting/hearing → must produce records before
```

**Architectural implication:** records-request workflow must look forward at upcoming meetings, not just count from request date.

## Cross-cluster constraints

### Constraint 1: BIP is part of IEP, not a sibling

- TEC §29.005(c) (OBL-028): BIP "shall be included as part of the student's individualized education program"
- §300.530(d), (f) (OBL-058): when behavior is a manifestation, FBA/BIP must be conducted/reviewed
- Architecture: BIP data nests inside IEP version; BIP modifications create IEP version revisions

### Constraint 2: PWN scope must align with consent revocation

- §300.300(b)(4) (OBL-048): parent may revoke consent in writing; agency may not continue services
- §300.503(a) (OBL-014): PWN required when agency proposes to change FAPE provision
- Question: is the agency's CESSATION of services in response to parent revocation a "change in placement" requiring PWN? OSEP guidance says yes; the agency must send PWN before stopping services.
- Architecture: revocation event → PWN draft → cessation effective date

### Constraint 3: Transition at 14 (Texas) interacts with transfer-of-rights at 17 (federal)

- At 14: transition planning starts (OBL-013)
- At 17 (one year before 18): transfer-of-rights notice in IEP (OBL-018)
- At 18: rights transfer (§300.520)
- The 14-to-18 period contains BOTH transition-planning AND age-of-majority-prep workflows running in parallel for the same student

### Constraint 4: Manifestation determination ARD ≠ annual ARD

- Both are ARDs (same composition rules)
- Annual is scheduled; manifestation is event-driven
- Manifestation has 10-school-day deadline; annual has 365-day deadline
- An annual ARD that happens to include manifestation determination is allowed; but they are distinct ARD-subtypes for record-keeping

### Constraint 5: 504-only student attendance in IEP-team activities

- A §504-only student does NOT have an IEP team (§300.321) — they have a §504 committee (§104.35(c))
- The committees overlap in personnel (parent, gen-ed teacher, knowledgeable person) but the legal authority differs
- Architecture: a single "team" abstraction may serve both, but the entity-type discriminator must be present

### Constraint 6: District calendar must be SHARED data

- FIIE timeline (§29.004): school days per district calendar
- ARD notice (§89.1045): school days per district calendar
- 10-school-day recess (§89.1050): school days per district calendar
- 10-cumulative-day removal (§300.530(b)): school days per district calendar
- 45-school-day IAES (§300.530(g)): school days per district calendar
- Architecture: every timeline calculation references the district instructional calendar. The calendar is district-scoped data, not a global constant.

## Compliance failure modes — ranked by likelihood × severity

Based on OCR Texas data, SOAH precedent, and TEA monitoring findings (paraphrased; see [compliance-failure-ranked.md](compliance-failure-ranked.md) when written for full ranking).

**Top failure modes the architecture should hardest defend against:**

1. **Missed 10-school-day manifestation determination deadline** (OBL-058) — extremely common; due-process trigger; comp ed exposure
2. **Pattern-of-removals not detected** (OBL-057) — district unilaterally exceeds 10 cumulative days without triggering services or manifestation procedure
3. **PWN missing required fields** (OBL-014) — most-cited procedural violation in SOAH cases; the architecture's 7-field validator can eliminate
4. **Spanish translation not provided when required** (OBL-021) — frequent OCR complaint; Texas-specific
5. **ARD held without parent / no documented attempt to reschedule** (§300.322(d), OBL-007) — frequent due-process trigger
6. **Stay-put violated during discipline appeal** (OBL-060) — Honig-precedent violation; injunctive relief
7. **Annual ARD missed (>365 days from prior)** (OBL-004) — basic procedural lapse; very common
8. **FIIE 45-school-day deadline missed** (OBL-001) — common; comp ed exposure
9. **REED not conducted before reevaluation** (OBL-006) — common procedural skip
10. **Implementer not informed of specific responsibilities** (OBL-044) — emerging area of due-process attention

The architecture's xstate machines + obligation-aware deadline calculator should make all 10 of these mechanically impossible-to-overlook for a case manager using the product.
