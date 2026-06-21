# Contradictions Catalog

Where two sources conflict. The architecture must satisfy the higher-authority source per [methodology.md](../methodology.md#source-authority-hierarchy); the lower-authority source is logged for context (it may describe what TEA monitors, what districts actually do, or what parents are told).

## Schema

```text
ID: CON-NNN
Sources: A (higher-authority) vs B (lower-authority)
Subject: brief statement of what the contradiction is about
A says: verbatim or paraphrase with citation
B says: verbatim or paraphrase with citation
Authority winner: A (per methodology hierarchy)
Architectural rule: the rule the system enforces
Observed risk: what could go wrong if a developer implements B instead of A
References: OBL-### tuples affected, ADR-### that captures the rule
```

## Index

| ID | Subject | A vs B | Winner |
| --- | --- | --- | --- |
| CON-001 | FIIE absence-extension formula | 19 TAC §89.1011(d)(1) vs prior workspace paraphrase | A (primary) |
| CON-002 | OBL-019 ARD recess citation locator | 19 TAC §89.1055(p)(1) vs original §89.1050 citation | A (primary) |
| CON-003 | OBL-025 autism strategies citation locator | 19 TAC §89.1055(g) vs original §89.1055(e) citation | A (primary) |
| CON-004 | OBL-007 5-school-day notice citation locator | 19 TAC §89.1050(d) + §89.1075(h) vs §89.1045 (does not exist) | A (primary) |
| CON-005 | OBL-005 triennial reeval state-anchor | 34 CFR §300.303 only vs original §89.1085 (different subject) | A (primary) |
| CON-006 | Restraint parent notification timing | 19 TAC §89.1053(e)(2)–(3) two events vs prior single-event paraphrase | A (primary) |
| CON-007 | Post-eligibility IEP anchor (federal vs Texas) | 34 CFR §300.323(c) (30 days post-eligibility) vs 19 TAC §89.1011(g) (30 calendar days post-FIE) | Concurrent (different anchors) |
| CON-008 | "School day" definition (federal silence vs Texas explicit) | TEC §29.004(a-2) + 19 TAC §89.1011(i) explicit vs federal silence | Texas controls in Texas tenancy |

---

## Entries

### CON-001 — FIIE absence-extension formula

- **Sources:** 19 TAC §89.1011(d)(1) (state administrative code, Authority 4) vs prior workspace paraphrase + prototype implementation (Authority 7 — derivative).
- **Subject:** when a student is absent ≥3 school days during the FIIE evaluation window, what is the deadline extension?
- **A says (primary):** "must be extended by a number of school days equal to the number of school days during that period on which the student has been absent" — i.e., extension = **full absence count** (not absences − 3).
- **B says (paraphrase):** earlier workspace materials and the prototype's `TIMELINE_OBL_001_FIIE` resolver implemented `extension = absences − 3` (the count above the 3-day threshold).
- **Authority winner:** A.
- **Architectural rule:** Trigger condition is `absences ≥ 3`. Extension amount is the full `absences` value (not `absences − 3`).
- **Observed risk:** If implemented as `absences − 3`, a student with many absences receives a shorter deadline than the law requires — the LEA could miss the actual FIIE deadline by days and trigger a procedural-violation finding.
- **References:** OBL-001. Prototype fix landed 2026-05-11 in [src/lib/deadlines/timelines.ts](../../../prototypes/iep-case-management/src/lib/deadlines/timelines.ts).

### CON-002 — OBL-019 ARD recess citation locator

- **Sources:** 19 TAC §89.1055(p)(1) (state administrative code, Authority 4) vs original obligations.md citation to §89.1050.
- **Subject:** which section of 19 TAC §89 holds the 10-school-day ARD recess rule?
- **A says (primary):** §89.1055(p)(1) — "The period of time for reconvening the ARD committee meeting must not exceed ten school days, unless the parties mutually agree otherwise." Includes the danger/expellable-offense carve-out at (p)(1).
- **B says (prior assumption):** the original obligation document and ADR-0003 assumed §89.1050 (the ARD-Committee section) housed the recess rule. §89.1050 governs ARD composition, notice, and convening — not recess.
- **Authority winner:** A.
- **Architectural rule:** OBL-019 cites §89.1055(p)(1). The danger/expellable-offense carve-out is mandatory and must be checked at recess-invocation time (encoded as `recessAllowed` guard in the ARD machine).
- **Observed risk:** A developer searching for the recess rule under §89.1050 finds nothing operative; if they revert to TEA secondary text, they may miss the carve-out entirely and recess in danger situations the rule prohibits.
- **References:** OBL-019, ADR-0003. Prototype guard added 2026-05-11 in [src/lib/machines/ard-lifecycle.ts](../../../prototypes/iep-case-management/src/lib/machines/ard-lifecycle.ts).

### CON-003 — OBL-025 autism-strategies citation locator

- **Sources:** 19 TAC §89.1055(g) (state administrative code, Authority 4) vs original obligations.md and ADR-0001 citation to §89.1055(e).
- **Subject:** which subsection of 19 TAC §89.1055 holds the 11 autism strategies?
- **A says (primary):** §89.1055(g)(1)–(11), with §89.1055(h) requiring the "not needed" statement.
- **B says (prior assumption):** original citation pointed at §89.1055(e); §89.1055(e) actually governs ESY-services identification in the IEP.
- **Authority winner:** A.
- **Architectural rule:** OBL-025 cites §89.1055(g). The 11 strategies must each have a per-strategy "considered" record; "not needed" requires §89.1055(h) statement + basis.
- **Observed risk:** A developer looking at §89.1055(e) for autism strategies finds ESY rules — they may either silently miss the autism obligation or invent a different list. The literal "11 strategies" enumeration in (g) must be verbatim-loaded into the validator.
- **References:** OBL-025, ADR-0001.

### CON-004 — OBL-007 5-school-day ARD notice citation locator

- **Sources:** 19 TAC §89.1050(d) and §89.1075(h) (state administrative code, Authority 4) vs original obligations.md citation to §89.1045.
- **Subject:** where in 19 TAC §89 is the 5-school-day written notice rule?
- **A says (primary):** §89.1050(d) (ARD notice) and §89.1075(h) (general PWN lead time). Both specify five school days.
- **B says (prior assumption):** original citation pointed at §89.1045. **§89.1045 does not exist in the current Subchapter AA compilation.**
- **Authority winner:** A.
- **Architectural rule:** OBL-007 cites §89.1050(d) and §89.1075(h). The deadline calculator's `TIMELINE_OBL_007_ARD_NOTICE` cites both.
- **Observed risk:** A developer looking up §89.1045 finds no rule and may assume the obligation is unverified; in fact it's well-anchored, just at different section numbers.
- **References:** OBL-007. Prototype citation updated 2026-05-11.

### CON-005 — OBL-005 triennial reevaluation state-anchor

- **Sources:** 34 CFR §300.303(b)(2) (federal regulation, Authority 2) vs original obligations.md cross-reference to 19 TAC §89.1085.
- **Subject:** does Texas have a state-specific triennial-reevaluation timeline, or only the federal rule?
- **A says (primary federal):** 34 CFR §300.303(b)(2) — reevaluation at least once every 3 years, unless parent and LEA agree it is unnecessary.
- **B says (assumed Texas anchor):** original obligations.md cross-referenced §89.1085 as if it operationalized the triennial. **§89.1085 actually governs TSBVI/TSD placement.** There is no Texas-specific triennial timeline in Subchapter AA.
- **Authority winner:** A.
- **Architectural rule:** OBL-005 cites federal only. The Texas-specific 19 TAC §89.1085 reference is removed.
- **Observed risk:** A developer reading §89.1085 looking for the reeval rule sees an unrelated section; may either get confused about what governs reeval, or invent a Texas-specific rule that doesn't exist.
- **References:** OBL-005. Prototype citation updated 2026-05-11.

### CON-006 — Restraint parent notification: one event vs two

- **Sources:** 19 TAC §89.1053(e)(2)–(3) (state administrative code, Authority 4) vs prior workspace single-event paraphrase + prototype implementation.
- **Subject:** how many parent notifications does a restraint event require, and on what timeline?
- **A says (primary):** Two distinct notifications. (e)(2): "good faith effort must be made to **verbally notify** the parent(s) regarding the use of restraint" on the day of restraint. (e)(3): "**Written notification** of the use of restraint must be placed in the mail or otherwise provided to the parent **within one school day** of the use of restraint."
- **B says (prior implementation):** prototype's `discipline.ts` originally stored a single `parentNotifiedAt` field.
- **Authority winner:** A.
- **Architectural rule:** The restraint sub-event records `parentNotifiedVerballyAt` (same day) AND `parentNotifiedInWritingAt` (within one school day). The 11 §89.1053(e)(5) documentation items are stored as `documentation` payload.
- **Observed risk:** Single-event tracking obscures whether the written notification deadline was met. A district that verbally notifies and never writes is non-compliant; the system must surface that gap.
- **References:** OBL-061. Prototype fix landed 2026-05-11 in [src/lib/machines/discipline.ts](../../../prototypes/iep-case-management/src/lib/machines/discipline.ts).

### CON-007 — Post-eligibility/post-FIE IEP anchor (federal vs Texas, different anchors)

- **Sources:** 34 CFR §300.323(c) (federal, Authority 2) vs 19 TAC §89.1011(g) (state administrative code, Authority 4).
- **Subject:** when must the IEP / initial placement decision be made after eligibility?
- **A says (federal):** §300.323(c)(1) — "[A]n IEP is in effect before special education and related services are provided to an eligible child under this part" and at §300.323(c)(2) — the IEP must be implemented "as soon as possible following the meetings described under §300.306 [eligibility determination]." The federal rule anchors **post-eligibility-determination**.
- **B says (Texas):** §89.1011(g) — "The admission, review, and dismissal (ARD) committee must make its decisions regarding a student's initial eligibility determination and, if appropriate, individualized education program (IEP) and placement **within 30 calendar days from the date of the completion of the written FIIE report**." Texas anchors **post-FIE-report-completion** (which precedes formal eligibility determination at the ARD meeting itself, since eligibility is *determined* at that ARD).
- **Authority winner:** Concurrent — neither contradicts the other. Texas's 30-calendar-day clock starts at FIE completion and naturally fold the eligibility determination + IEP into the same meeting. Federal §300.323(c) is satisfied when Texas's ARD meets within 30 days because eligibility and IEP are made concurrently.
- **Architectural rule:** OBL-002 uses Texas's anchor (FIE completion + 30 cal days) and the summer carve-outs in §89.1011(g). Federal text doesn't add a different deadline; it just describes the same event.
- **Observed risk:** A developer trying to compute a deadline from "eligibility determination" instead of "FIE completion" will be off by a few days — the FIE report typically precedes the ARD by 5+ school days per §89.1011(h).
- **References:** OBL-002.

### CON-008 — "School day" definition (federal silence vs Texas explicit)

- **Sources:** TEC §29.004(a-2) + 19 TAC §89.1011(i) (Texas, Authority 3/4) vs 34 CFR §300.11(c) (federal, Authority 2 — narrower scope).
- **Subject:** what counts as a "school day" for special-education timeline arithmetic?
- **A says (federal):** §300.11(c) defines "school day" as "any day, including a partial day that children are in attendance at school for instructional purposes." This excludes summer-break days but doesn't explicitly call out the spring-to-fall boundary or in-year holidays.
- **B says (Texas):** TEC §29.004(a-2): "'school day' does not include a day that falls after the last instructional day of the spring school term and before the first instructional day of the subsequent fall school term." 19 TAC §89.1011(i) explicitly mirrors this for FIIE-timeline purposes.
- **Authority winner:** Concurrent — Texas's explicit definition operationalizes the federal silence. In a Texas tenant, the Texas definition controls; in any tenant, the federal definition applies. For this product (Texas-only), Texas controls.
- **Architectural rule:** The district-instructional-calendar module's `isSchoolDay` function uses the Texas definition: `firstInstructionalDay <= date <= lastInstructionalDay` AND date not in `nonInstructionalDates`. Out-of-calendar days (summer) are never school days.
- **Observed risk:** A developer adopting only the federal definition might count partial in-service days or might miscompute the summer boundary; the Texas rule is cleaner and operative for this product.
- **References:** All school-day-based obligations (OBL-001, OBL-007, OBL-019, OBL-057, OBL-058, OBL-059). Prototype: [src/lib/deadlines/calendar.ts](../../../prototypes/iep-case-management/src/lib/deadlines/calendar.ts).
