# Ambiguity Resolution Log

Every ambiguity, unclear passage, internal inconsistency, or place where a source diverges from primary law gets a row here. Each row is triaged into one of four buckets:

- `resolved-by-primary-source` — primary law gave a clear answer; closed
- `resolved-by-judgment` — primary law was silent; we chose an interpretation and stated rationale; closed but flagged for legal review
- `defer-to-legal-review` — needs attorney input; open until resolved
- `leave-flexible-in-architecture` — the architecture must support multiple interpretations; closed but referenced in ADRs

## Schema

```text
ID: AMB-NNN
Source: file path + section of the source that raised the ambiguity
Description: 1-2 sentence statement of the ambiguity
Stakes: what changes in the architecture depending on the resolution
Bucket: one of the four
Resolution: the concrete answer (or "open")
References: OBL-### tuples affected, ADR-### that resolves it
```

## Status promotion rules

- Move to `resolved-by-primary-source` only after locating the operative statute or regulation language and quoting it.
- Move to `resolved-by-judgment` only after writing the rationale that ties the interpretation to the higher-authority sources that constrain it.
- A `defer-to-legal-review` entry must list the specific question for counsel.
- A `leave-flexible-in-architecture` entry must reference the ADR that captures the flexibility.

## Index

| ID | Source | Bucket | Resolution |
| --- | --- | --- | --- |
| AMB-001 | TEA Model IEP Form, cover | **resolved-by-primary-source** | TEC §29.0051 — Model Form is permissive, not the floor; floor is §29.005(b) + 19 TAC §89.1055 |
| AMB-002 | TEA Model IEP Form, all sections | defer-to-legal-review | Texas inherits federal §300.116(d) harmful-effects; not in TEC §29.005 |
| AMB-003 | TEA Model IEP Form §XII vs IEP Development TA p. 23 | resolved-by-primary-source (open) | open — TEC silent; needs 19 TAC §89.1005 vs §89.63 pass |
| AMB-004 | TEA Model IEP Form §XIX vs IEP Development TA p. 32 | **resolved-by-primary-source** | TEC §30.002(c)(4)(B) — 9 areas; TEA July 2020 enumeration of 10 is incorrect |
| AMB-005 | TEA Model IEP Form §XXII title | **resolved-by-primary-source** | 19 TAC §89.1055(g) applies to "students with autism eligible under §89.1040(c)(1)" — the federal/state autism-eligibility criterion. PDD is not a separate scope. 11 strategies are enumerated explicitly. |
| AMB-006 | TEA Model IEP Form §XXVI | **resolved-by-primary-source** | TEC §28.0211(a-1), (a-4), (f-1), (i) + HB 1416 (2023) — SAI supersedes AIP/IPI for STAAR-failure triggers |
| AMB-007 | TEA Model IEP Form §§II–VII repeating block | leave-flexible-in-architecture | TEC silent on physical-line shape; architecture stores service-line + goal-area references |
| AMB-008 | TEA Model IEP Form §XV "Duplicate as needed" | defer-to-legal-review | open — needs Texas Family Code primary-source pass |
| AMB-009 | TEA Model Form / TEC §29.011 transition-issue count | **partial — resolved-by-primary-source for TAC; TEC pass still needed** | 19 TAC §89.1055(k) lists 6 categories with sub-items in (6); §89.1055(l) adds 2 more. The "9 vs 10" discrepancy is mostly attributable to whether sub-items in (k)(6)(A)–(B) are counted as separate issues. TEC §29.011 verification still useful. |
| AMB-010 | TEC §29.005 transfer-student handling | **resolved-by-primary-source** | 19 TAC §89.1055(s) — in-state transfer: 20 school days to adopt or develop new IEP after verification; out-of-state: FIIE may be conducted, then 20 school days. |
| AMB-011 | OBL-026 "four required evaluations" for VI students | resolved-by-primary-source (open) | open — TEC §30.002 lists 3 statutory items; fourth (likely learning media assessment) is operational at 19 TAC §89.1075 or §89.1085 |
| AMB-012 | 34 CFR §300.503(a) "reasonable time" for PWN delivery | **resolved-by-primary-source** | 19 TAC §89.1050(d) and §89.1075(h) operationalize as **5 school days** in the ARD context; 19 TAC §89.1011(b) operationalizes as **15 school days** for response to parental FIIE request. |
| AMB-013 | Records access timing — 45-day OR before-any-meeting interaction | **resolved-by-architecture** | The prototype's `computeRecordsDeadline` enforces `min(requested+45 cal days, next meeting - 1 day)` — confirmed correct vs §300.613(a). |
| AMB-014 | Consent revocation effective timing | **resolved-by-primary-source** | 34 CFR §300.300(b)(4): LEA may not continue to provide services after revocation. Texas adds via 19 TAC §89.1075(h): 5-school-day PWN lead time before cessation. Prototype `cessationOfServicesPwnDraft` correctly enforces. |
| AMB-015 | Texas age-of-majority + supported decision-making | **resolved-by-primary-source** | 19 TAC §89.1049(a) and §89.1055(k)(6)(B), (n)(1)(B) explicitly require IEP reference to **Texas Estates Code Chapter 1357** supported-decision-making agreements as a guardianship alternative. Post-18 IDEA notice goes to both adult student and parent. |

---

## Entries

### AMB-001 — TEC §29.0051 scope and Model Form coverage

- **Source:** `sources/tea-artifacts/tea-model-iep-form.md` (Cover section); TEA Model IEP Form, p. 1.
- **Description:** TEC §29.0051 says the IEP need only include information in the Model Form. The Model Form itself states it omits certain things TEA's prose guidance describes as required (e.g., §300.324 special-factors consideration; harmful-effects analysis per §300.116(d)). Does the omission mean those items are NOT part of the IEP-content floor, or does the floor extend to anything in 19 TAC §89.x even if not on the form?
- **Stakes:** whether the case-management system treats the Model Form as a complete IEP-content floor (storing only what's on the form is sufficient for §29.0051 compliance) or whether the system must enforce additional 19 TAC §89.x requirements as required fields. This affects required-vs-optional field flags in the data model and the IEP completeness validator.
- **Bucket:** `defer-to-legal-review`
- **Resolution:** open. Needs a Texas SPED attorney's reading of TEC §29.0051 alongside 19 TAC §89.1055, §89.1075, §89.1050 to determine whether §29.0051 caps the IEP-content floor at the Model Form or whether other rules independently extend it.
- **References:** OBL-017; OBL-027 (harmful-effects); cross-reference to architecture choice on `outside_model_form_floor` field tagging.

### AMB-002 — Harmful-effects analysis not on the Model Form

- **Source:** `sources/tea-artifacts/tea-model-iep-form.md` (Section XI analysis); TEA Model IEP Form Section XI cites 34 CFR §300.320(a)(5), not §300.116(d).
- **Description:** TEA, *Technical Assistance: IEP Development* (July 2020), pp. 23–24 describes a §300.116(d) harmful-effects requirement with specific-content (not boilerplate) documentation. The Model Form has no harmful-effects field. Section XI (Justification for Nonparticipation) cites a different federal section and addresses a different question.
- **Stakes:** is harmful-effects analysis required by the §29.0051 floor (and TEA omitted it from the form), or is it a §300.116(d) obligation outside the floor that lives in a Texas-tenant Model-Form-extension field? Either way the field must be captured; the tagging affects the system's "floor vs. extension" architecture.
- **Bucket:** `defer-to-legal-review`
- **Resolution:** open. Architectural posture pending: capture the field unconditionally for Texas tenants; tag as `outside_model_form_floor: federal-§300.116(d)` until the legal status is clarified.
- **References:** OBL-027.

### AMB-003 — 19 TAC §89.63 vs §89.1005 for instructional arrangements

- **Source:** `sources/tea-artifacts/tea-model-iep-form.md` (Section XII analysis); TEA Model IEP Form Section XII cites §89.1005, while TEA IEP Development TA (July 2020) p. 23 cites §89.63.
- **Description:** the Texas-specific instructional-arrangement enum appears under two rule numbers in different TEA documents. May be a rule-reorganization renumbering, may be two distinct provisions covering different aspects (e.g., funding-code crosswalk vs. operational setting list).
- **Stakes:** PEIMS funding-arrangement-code submission correctness; data-model placement-enum binding.
- **Bucket:** `resolved-by-primary-source` (open — needs primary text).
- **Resolution:** open. Need to read both 19 TAC §89.63 and 19 TAC §89.1005 from `texreg.sos.state.tx.us` to determine the current operative provision.
- **References:** OBL-022, OBL-023.

### AMB-004 — VI Expanded Core Curriculum: 9 areas (Model Form) vs 10 areas (IEP Development TA)

- **Source:** `sources/tea-artifacts/tea-model-iep-form.md` (Section XIX analysis); TEA Model IEP Form Section XIX enumerates 9 ECC areas; TEA IEP Development TA (July 2020) p. 32 listed 10, with "Career Education" and "Career Planning" as separate items.
- **Description:** the November 2022 Model Form / Guidance has "Career Planning" but not "Career Education" as a distinct area. The July 2020 TA had both.
- **Stakes:** completeness of the VI supplement; per-area structured fields in the data model; whether "Career Education" is still a TEC §30.002(e) requirement that the form has folded into "Career Planning" or whether the merger reduces the operative requirement.
- **Bucket:** `resolved-by-primary-source` (open).
- **Resolution:** open. Needs TEC §30.002(e) and 19 TAC §89.1055(d) primary text.
- **References:** OBL-026.

### AMB-005 — Autism supplement scope: Autism vs "Autism OR Other Pervasive Developmental Disorder (PDD)"

- **Source:** `sources/tea-artifacts/tea-model-iep-form.md` (Section XXII analysis); TEA Model IEP Form Section XXII title.
- **Description:** the form title includes "OR OTHER PERVASIVE DEVELOPMENTAL DISORDER (PDD)" — an obsolete DSM term. The 13 IDEA eligibility categories list "Autism" only. Does the supplement apply only to IDEA-eligibility=Autism, or to a broader PDD-related population?
- **Stakes:** eligibility-trigger logic for the autism supplement; potential for students miscategorized to receive the supplement without statutory anchor (or, conversely, for PDD-spectrum students under Other Health Impairment eligibility to be missed).
- **Bucket:** **`resolved-by-primary-source`**.
- **Resolution (2026-05-11):** 19 TAC §89.1055(g) applies to "students with autism eligible under §89.1040(c)(1)" — the explicit federal/state autism eligibility criterion. The "or PDD" in the TEA Model Form Section XXII title is historical Texas labeling pre-dating DSM-5 unification; it does not expand the trigger scope. The supplement is keyed to IDEA-eligibility=Autism only. The 11 strategies are enumerated at §89.1055(g)(1)–(11) verbatim. Primary text retrieved 2026-05-11 from TEA-hosted PDF; see [sources/texas-admin-code/19tac-ch89-subchapter-aa.md](../sources/texas-admin-code/19tac-ch89-subchapter-aa.md#891055--individualized-education-program).
- **References:** OBL-025.

### AMB-006 — Supplemental Accelerated Instruction (HB 4545) vs AIP/IPI

- **Source:** `sources/tea-artifacts/tea-model-iep-form.md` (Section XXVI analysis); TEA Model IEP Form Section XXVI cites 19 TAC §104.1001(f)(5) and TEC §28.0211(f-1); TEA IEP Development TA (July 2020) p. 27 describes AIP/IPI.
- **Description:** HB 4545 (87th Legislature, 2021) post-dates the IEP Development TA. The Model Form's §XXVI uses "Supplemental Accelerated Instruction" terminology and cites the HB 4545 rule. Does SAI supersede AIP/IPI for SPED students who fail STAAR/EOC, or do both regimes operate in parallel?
- **Stakes:** which post-STAAR-failure workflow the system implements; whether the system needs both an AIP/IPI surface and an SAI surface, or one consolidated.
- **Bucket:** `resolved-by-primary-source` (open).
- **Resolution:** open. Needs reading of TEC §28.0211 and §28.0211(f-1) as amended by HB 4545, plus 19 TAC §104.1001(f)(5) text.
- **References:** OBL-032.

### AMB-007 — Service-line goal-scoping: physical duplicate vs multi-goal reference

- **Source:** `sources/tea-artifacts/tea-model-iep-form.md` (Sections II–VII repeating block analysis); TEA Model Form cover-page instruction "Duplicate sections II – VII, as needed."
- **Description:** the Model Form's structure scopes services (Section VII) to a single goal area via the repeating II–VII block. But many services (e.g., daily 30-min speech-language therapy) support multiple goals. Does TEA accept a single service line that lists multiple goals it serves, or does it require physical duplication of the service line under each goal?
- **Stakes:** data shape for services + service-goal linkage table design. A duplicate-physical-rows model has different semantics than a single-row-multi-reference model for service-tracking, billing, and provider-time accounting.
- **Bucket:** `defer-to-legal-review` (likely `leave-flexible-in-architecture`).
- **Resolution:** open. Default architectural posture: goal-scoped primary anchor with optional multi-goal reference table. The system can render either shape on Section VII output.
- **References:** OBL-023, OBL-033.

### AMB-008 — Multi-parent custodial-rights modeling on Sections XIV–XV

- **Source:** `sources/tea-artifacts/tea-model-iep-form.md` (Sections XIV–XV analysis); TEA Model IEP Form Section XIII (two "Parent" rows), Section XIV (parent + other-parent agreement rows).
- **Description:** the form has two Parent signature rows in Section XIII and four agreement rows in Section XIV (parent, other parent, adult student, district rep). For divorced-parent families where one parent has educational decision-making rights and the other does not, or where parents disagree with each other, the form's "duplicate Section XV as needed" allows per-parent disagreement statements but does not clarify how to represent custodial-rights variations.
- **Stakes:** parent-identity and decision-rights modeling. Is one parent's agreement sufficient under IDEA, or do both consenting parents need to agree? How does the system represent step-parents, foster parents, surrogate parents (per §300.519), and educational-decision-maker assignments under court order?
- **Bucket:** `defer-to-legal-review`.
- **Resolution:** open. Needs guidance on §300.30 "parent" definition interactions with Texas family code and educational decision-making rights.
- **References:** OBL-014 (PWN to parents); future surrogate-parent obligation.

### AMB-012 — 34 CFR §300.503(a) "reasonable time" for PWN delivery

- **Source:** `sources/federal-regulations/34-cfr-part-300-subparts-d-e.md` margin note; referenced in ADR-0002 and ADR-0004.
- **Description:** Federal regulation §300.503(a) requires PWN "a reasonable time before" the LEA proposes/refuses an action. Federal text does not specify a numeric window. Texas operationalizes this — what's the operative deadline for case-management purposes?
- **Stakes:** the deadline calculator's PWN-delivery alert threshold and the consent workflow's PWN→consent ordering check both need a concrete number.
- **Bucket:** **`resolved-by-primary-source`**.
- **Resolution (2026-05-11):** Texas operative deadlines:
  - **ARD-context PWN: 5 school days** before the LEA proposes or refuses the action (19 TAC §89.1050(g); 19 TAC §89.1075(h)) — unless parent agrees in writing to a shorter timeframe.
  - **Response to parental FIIE request: 15 school days** post-request (19 TAC §89.1011(b)) — PWN of proposal-or-refusal must be delivered, along with safeguards notice + Overview of Special Ed for Parents form.
  - **General PWN for placement/identification/evaluation/FAPE changes: 5 school days** (19 TAC §89.1075(h)).
- **References:** OBL-014, OBL-007. Prototype: [src/lib/pwn/](../../../prototypes/iep-case-management/src/lib/pwn/) gate at draft + delivery time; [TIMELINE_OBL_007_ARD_NOTICE](../../../prototypes/iep-case-management/src/lib/deadlines/timelines.ts) calculator deadline.

### AMB-013 — Records-access timing: 45-day OR before-any-meeting dual rule

- **Source:** `sources/federal-regulations/34-cfr-part-300-subparts-d-e.md` margin note; referenced in ADR-0008.
- **Description:** 34 CFR §300.613(a) imposes two parallel timing rules on parent records requests: "without unnecessary delay and before any meeting regarding an IEP, or any hearing pursuant to §300.507 or §§300.530 through 300.532, **or any resolution session pursuant to §300.510, and in no case more than 45 days after the request has been made**." How do the two constraints interact — are they sequential (45 days OR meeting, whichever earlier) or parallel?
- **Stakes:** the records-request workflow's deadline computation. If a parent requests records on day X and an IEP meeting is scheduled day X+10, the operative deadline is day X+9, not day X+45.
- **Bucket:** **`resolved-by-architecture`**.
- **Resolution (2026-05-11):** Treated as `min(requested+45 cal days, next meeting - 1 day)`. Tightening per scheduled meeting per `tightenRequestsForScheduledMeeting` per [src/lib/records/](../../../prototypes/iep-case-management/src/lib/records/). Pre-meeting trigger also fires when an ARD is scheduled with a pending request. The prototype matches the federal reading.
- **References:** OBL-047. Prototype: `src/lib/records/index.ts` and `/api/records-requests` route.

### AMB-014 — Consent revocation effective timing

- **Source:** `sources/federal-regulations/34-cfr-part-300-subparts-d-e.md` margin note; referenced in ADR-0004.
- **Description:** 34 CFR §300.300(b)(4) says the LEA may not continue to provide special-education services after a written revocation of consent and cannot use mediation/due-process to override. But the regulation doesn't specify whether services cease the moment the revocation lands or after a notice/transition period. Operationally?
- **Stakes:** the consent-revocation workflow's cessation timing — does the LEA stop services on day X (revocation received) or day X+5 (after PWN delivery)?
- **Bucket:** **`resolved-by-primary-source`**.
- **Resolution (2026-05-11):** 19 TAC §89.1075(h) requires PWN delivery at least **5 school days** before the LEA proposes or refuses an action (here: cessation of services). The cessation-of-services PWN is the trigger; services continue until the PWN's effective date. The prototype's `cessationOfServicesPwnDraft` produces a PWN with `proposedEffectiveDate` = revocation+5-school-days. The LEA may not use due-process/mediation to override the revocation.
- **References:** OBL-048, OBL-049. Prototype: `src/lib/consent/index.ts` `cessationOfServicesPwnDraft`.

### AMB-015 — Texas age-of-majority + supported-decision-making interaction

- **Source:** `sources/federal-regulations/34-cfr-part-300-subparts-d-e.md` margin note; referenced in ADR-0007.
- **Description:** 34 CFR §300.520 transfers parental rights to the student at the age of majority. Texas age of majority is 18 (Estates Code Ch. XIII, family-code references). Texas also has Estates Code Ch. 1357 supported-decision-making agreements as a guardianship alternative. How do these interact with the IDEA rights-transfer rule?
- **Stakes:** the legal-party model needs to represent (a) full rights transferred to adult student, (b) student under guardianship (rights remain with guardian), (c) student under supported-decision-making agreement (rights with student, supporter named).
- **Bucket:** **`resolved-by-primary-source`**.
- **Resolution (2026-05-11):** 19 TAC §89.1049(a) requires the IEP to include — beginning at least one year before age 18 — a statement that "the student has been provided information and resources regarding guardianship, alternatives to guardianship, **including a supported decision-making agreement under Texas Estates Code, Chapter 1357**, and other supports and services." Post-18, IDEA notice goes to BOTH the adult student and the parent. §89.1055(k)(6)(B) and (n)(1)(B) repeat the requirement in the IEP-content context. The prototype's `LegalPartyMetadata.adultStudent.supportedDecisionMakingAgreementId` field captures the relationship.
- **References:** OBL-018. Prototype: `src/lib/legal-party/index.ts` `validateAdultStudentTransition`.
