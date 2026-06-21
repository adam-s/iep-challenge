# ADR-0001: IEP content model anchored to TEC §29.005(b) + 19 TAC §89.1055, not the Model Form

**Status:** adopted

## Context

OBL-017 originally framed the TEA Model IEP Form as the statutory IEP-content floor under TEC §29.0051. The Phase A.1.2 primary-source pass showed this framing is wrong: §29.0051 makes the Model Form **permissive** ("a school district may use the form"), not the floor. The statutory floor is **TEC §29.005(b) + 19 TAC §89.1055**, which together specify required IEP content. The Model Form is a TEA-curated compliance vehicle that, when used in full, satisfies those requirements.

The IEP data model must anchor to the statutory content set, not the form's presentation. Future Texas Model Form revisions (which are TEA editorial decisions, not statutory changes) must not break the schema.

## Constraints (obligations)

- [OBL-011](../obligations.md) — IEP content: measurable annual goals (verified-against-primary, 34 CFR §300.320(a)(2))
- [OBL-017](../obligations.md) — Model Form is permissive, not the floor (challenged; reframed)
- [OBL-022](../obligations.md) — Services not based on category/availability/convenience
- [OBL-023](../obligations.md) — Service-line 5-field shape (frequency, duration, location, start/end)
- [OBL-025](../obligations.md) — Autism supplement 11 strategies (**verified-against-primary**, 19 TAC §89.1055(g)(1)–(11) — NOT §89.1055(e) as originally cited; closes AMB-005)
- [OBL-026](../obligations.md) — VI supplement: braille presumption + 9 ECC areas (verified, TEC §30.002(f) + §30.002(c)(4)(B))
- [OBL-027](../obligations.md) — Harmful-effects analysis (extracted, federal §300.116(d) inheritance)
- [OBL-029](../obligations.md) — Alternate-assessment justification 3-field shape
- [OBL-031](../obligations.md) — Postsecondary goals at age 16 (verified, 34 CFR §300.320(b))
- [OBL-045](../obligations.md) — Special factors consideration 5-item checklist (verified, 34 CFR §300.324(a)(2))
- [OBL-068](../obligations.md) — Endrew F. ambition standard (verified, Endrew F. v. Douglas County)
- [OBL-070](../obligations.md) — Indicator 13 8-component transition IEP (verified, OSEP SPP/APR)
- [AMB-001](../synthesis/ambiguity-resolution-log.md) — resolved: Model Form is permissive

## Decision

The IEP data model is anchored to the **content requirements of TEC §29.005(b) + 19 TAC §89.1055 + 34 CFR §300.320 + supplements at TEC §30.002 (VI) and 19 TAC §89.1055(e) (autism)**. The TEA Model IEP Form is treated as **one valid presentation** of those fields, with field-level tags marking whether each schema element is `required_by_statute`, `required_by_admin_rule`, `required_by_federal_floor`, `texas_specific_extension`, `model_form_present`, or `outside_floor`.

The schema's core IEP version entity contains:

- **PLAAFP block** (§300.320(a)(1)) — narrative + structured assessment data; per-domain (academic, functional)
- **Annual goals block** (§300.320(a)(2) + 19 TAC §89.1055) — list of goal records, each with: 4 components (timeframe, conditions, behavior, criterion) + measurement method (from Show Me library per OBL-069) + reporting cadence + baseline + target + TEKS-link (academic) or domain (functional) + benchmarks (required if alt-assessment per OBL-012)
- **Services block** (§300.320(a)(4), (a)(7) + 19 TAC §89.1075) — list of service-line records, each with 5 required fields (frequency, duration, location, start/end, provider) per OBL-023, plus goal-area linkage per OBL-033
- **LRE statement** (§300.320(a)(5))
- **Assessment participation block** (§300.320(a)(6)) — accommodations + (if alt-assessment) per-content-area justification (3 fields per OBL-029, OBL-034)
- **Special factors consideration record** (§300.324(a)(2)) — 5-item checklist with per-factor consideration/inclusion + rationale (OBL-045)
- **Supplements block** — conditional based on student eligibility category:
  - **Autism supplement** (19 TAC §89.1055(e)) — per-strategy considered/included flags + rationale (OBL-025)
  - **VI supplement** (TEC §30.002) — braille determination + ECC 9-area coverage record + evaluations (OBL-026)
  - **AI supplement** (TEC §30.002 area + 19 TAC) — auditory accommodation specifics
  - **Other supplements** as TEA rules add them
- **Transition block** — conditional based on age:
  - At 14+: Texas transition issues considered (per 19 TAC §89.1055(k)–(l); AMB-009 partially resolved 2026-05-11 — §89.1055(k) lists 6 categories with sub-items in (k)(6), (l) adds 2; the "9 vs 10" discrepancy reflects whether sub-items count separately)
  - At 16+: federal postsecondary goals (training/education/employment/independent living) per OBL-031
  - Indicator-13 8-component conformance check per OBL-070
- **BIP** — nested artifact when applicable (OBL-028)
- **ARD record** — per-member signature + agree/disagree + meeting metadata (OBL-037, OBL-038)

The Texas Model IEP Form (November 2022) is treated as one rendering of this schema. New presentations (district variants, future TEA revisions) are different renderings of the same underlying data.

## Alternatives considered

1. **Anchor to TEA Model IEP Form fields directly** — rejected. Model Form is permissive (TEC §29.0051), not the floor. Tying schema to the Form means breaking schema when TEA revises the Form (editorial change, not statutory).
2. **Anchor to 34 CFR §300.320 only** — rejected. Texas exceeds federal floor on multiple items (Spanish translation OBL-021, VI supplement OBL-026, age-14 transition OBL-013, ARD signature requirements OBL-037). Federal-only schema undershoots Texas requirements.
3. **Anchor to TEC §29.005(b) + 19 TAC §89.1055 + supplements, with Model Form as presentation (chosen)** — captures statutory floor + admin-rule operationalization + Texas-specific extensions. Schema-stable through Model Form revisions. Architectural flexibility to support multi-state by varying the admin-rule layer.

## Consequences

**Enables:**

- Future cross-state generalization by swapping the admin-rule layer (e.g., California's analogous rules) without touching the statutory layer
- Multiple form presentations (Texas Model Form, district custom forms, future TEA revisions) without schema changes
- Clear field-authority tagging that supports "this is statutory vs this is recommendation" UI distinction
- Compliance-validator implementation: a goal record can be checked against §29.005(b) requirements + §89.1055 requirements + applicable supplements independently

**Forecloses:**

- "The Model Form is our schema" shortcut. The architecture must do the harder work of statutory mapping.
- Direct one-to-one mapping of form pages to database tables; the relationship is many-to-many.

**Migration cost if wrong:** moderate. Field-authority tags can be re-tagged. Schema would survive a TEA-Model-Form change because the schema doesn't depend on the Form.

## Failure modes

- **Texas extensions get missed in v1.** Mitigation: a per-extension validator that the IEP-completeness checker runs.
- **TEA publishes a new Model Form with different section numbering.** Mitigation: form-rendering layer is decoupled from schema; new form is a new presentation.
- **Supplement schema is rigid.** Mitigation: supplements are conditional sub-records; new supplements (e.g., dyslexia, deaf-blind) extend the schema without disrupting core.

## References

- [synthesis/a1-texas-iep-spine.md](../synthesis/a1-texas-iep-spine.md) — Texas spine analysis
- [synthesis/obligation-interaction-map.md](../synthesis/obligation-interaction-map.md) — Family 1 and Constraint 1 inform this
- [sources/tea-artifacts/tea-model-iep-form.md](../sources/tea-artifacts/tea-model-iep-form.md) — Model Form analysis (the presentation)
- [sources/texas-statute/tec-ch29.md](../sources/texas-statute/tec-ch29.md) — TEC §29.005(b) statutory floor
- spec section: [case-management.md](../../../temp/texas-funcational-product/case-management.md) — C8 (PLAAFP autofill), C9 (ARD prep packet)
- existing app: [prototypes/iep-case-management/src/db/schema/iep.ts](../../../prototypes/iep-case-management/src/db/schema/iep.ts)
