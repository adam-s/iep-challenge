# SCOTUS FAPE precedent — Rowley, Honig, Endrew F.

## Metadata

- **Publisher:** U.S. Supreme Court
- **Authority level:** **6** — federal court precedent (per [methodology.md](../../methodology.md#source-authority-hierarchy))
- **Access date:** 2026-05-11
- **URLs (text retrieved):**
  - Rowley: <https://www.law.cornell.edu/supremecourt/text/458/176>
  - Honig: <https://www.law.cornell.edu/supremecourt/text/484/305>
  - Endrew F.: <https://www.law.cornell.edu/supremecourt/text/15-827>

## Summary

These three cases define the operative FAPE substantive standard for the case-management product. Rowley (1982) set the original two-part inquiry; Honig (1988) constrained how districts can unilaterally remove students; Endrew F. (2017) elevated the substantive bar from "more than de minimis" to "reasonably calculated to enable a child to make progress appropriate in light of the child's circumstances."

Per ADR-0001 (IEP content model), the prototype's `goals` substantive validator must enforce **Endrew F.**'s "appropriately ambitious" standard. Per ADR-0005 (discipline state machine), the discipline removal logic must enforce **Honig**'s 10-school-day baseline and stay-put doctrine.

---

## Board of Education v. Rowley, 458 U.S. 176 (1982)

**Decision:** 6-3. Rehnquist J. (majority); White J. dissenting (joined by Brennan + Marshall).

**Operative two-part FAPE inquiry (verbatim):**

> "First, has the State complied with the procedures set forth in the Act? And second, is the individualized educational program developed through the Act's procedures reasonably calculated to enable the child to receive educational benefits?"

**Rejection of "maximum potential" standard:**

> "States [are not required to] maximize the potential of handicapped children commensurate with the opportunity provided nonhandicapped children."

**Substantive standard for mainstreamed students:**

> "Personalized instruction with sufficient support services to permit the child to benefit educationally" — at public expense, meeting state standards, conforming to the child's IEP. For mainstreamed students specifically, the IEP should be "reasonably calculated to enable the child to achieve passing marks and advance from grade to grade."

**Bearing on the prototype:**

- The two-part inquiry is the load-bearing FAPE standard. Procedural violations are tracked by the audit log + canPerform layer; substantive review is the goals validator and PWN evaluationBasis content.
- "Reasonably calculated" is the operative phrase. Rowley's "merely some benefit" reading is **superseded** by Endrew F.'s "appropriately ambitious" — see below.

---

## Honig v. Doe, 484 U.S. 305 (1988)

**Decision:** 6-2. Brennan J. (majority); Scalia J. dissenting on mootness grounds only (joined by O'Connor).

**Operative stay-put provision (verbatim, 20 U.S.C. § 1415(e)(3), now §1415(j)):**

> "[T]he child *shall* remain in the then current educational placement" during pending proceedings.

**Core holding:**

> School districts **cannot unilaterally exclude disabled students** for dangerous or disruptive conduct arising from their disabilities during the pendency of review proceedings.

**10-school-day baseline:**

> The Court deferred to Department of Education guidance permitting temporary suspensions up to 10 school-days without constituting a prohibited "change in placement." **Suspensions exceeding 10 days violate the stay-put provision.**

**Dangerousness standard for longer removal:**

> Officials must file for court injunctive relief and demonstrate that "maintaining the child in his or her current placement is substantially likely to result in injury" to the student or others.

**Rejection of inherent emergency exception:**

> "Congress deliberately omitted such language after considering relevant case law." No implied emergency authority for districts to bypass the stay-put procedure.

**Bearing on the prototype:**

- The 10-school-day cumulative-removal threshold is the **Honig baseline**, not a TEA invention. The discipline state machine's `CUMULATIVE_THRESHOLD = 10` derives directly from this holding.
- Stay-put is encoded as the `stay_put_in_iaes` state in the discipline machine — a parent appeal during IAES placement freezes the placement.
- The dangerousness standard governs **§300.530(g) special-circumstance** placements (weapon/drugs/serious bodily injury); for other behavior, the district must complete the manifestation-determination workflow before any change of placement beyond 10 cumulative days.

---

## Endrew F. v. Douglas County School District, 580 U.S. 386 (2017)

**Decision:** Unanimous. Roberts CJ (majority).

**Rejection of "merely more than de minimis" standard:**

> "When all is said and done, a student offered an educational program providing 'merely more than de minimis' progress from year to year can hardly be said to have been offered an education at all."

**New operative FAPE standard (verbatim, p. 9):**

> "To meet its substantive obligation under the IDEA, a school must offer an IEP reasonably calculated to enable a child to make progress appropriate in light of the child's circumstances."

**"Appropriately ambitious" standard (verbatim, p. 15):**

> "If that is not a reasonable prospect for a child, his IEP need not aim for grade-level advancement. But his educational program must be **appropriately ambitious** in light of his circumstances, just as advancement from grade to grade is appropriately ambitious for most children in the regular classroom. The goals may differ, but every child should have the chance to meet **challenging objectives**."

**Bearing on the prototype:**

- This is the controlling FAPE substantive standard. The IEP goals validator must enforce that goals are **measurable** (timeframe/condition/behavior/criterion per 19 TAC §89.1055(b)) AND **appropriately ambitious** (Endrew F. p. 15). The latter is judgment-laden; the prototype surfaces it as a guidance signal on goals that are recycled year-over-year or that show no measurable upward criterion shift.
- For students not on the grade-level track, the goals must still be "challenging" relative to the student's circumstances — flat or stagnant trajectories signal FAPE risk.
- PWN rationale + alternatives-considered fields must articulate why proposed services / placement are "reasonably calculated to enable progress appropriate" — a boilerplate rationale fails the Endrew F. standard at due-process.

---

## Operative implications synthesized

| Doctrine | Source | Prototype location |
| --- | --- | --- |
| Two-part FAPE inquiry (procedural + substantive) | Rowley | audit log + goals validator |
| "Reasonably calculated" standard (post-Endrew: "appropriate progress in light of circumstances") | Endrew F. (refining Rowley) | goals validator + PWN rationale validator |
| "Appropriately ambitious" goals | Endrew F. p. 15 | goals validator (judgmental signal, not hard fail) |
| 10-school-day cumulative removal | Honig + 34 CFR §300.530(b) | discipline machine `CUMULATIVE_THRESHOLD = 10` |
| Stay-put doctrine during proceedings | Honig + 20 U.S.C. §1415(j) | discipline machine `stay_put_in_iaes` state |
| Dangerousness exception requires court injunction | Honig | NOT in prototype — outside case-management scope (district counsel workflow) |
| §300.530(g) special-circumstance carve-out (weapons/drugs/SBI) | 34 CFR — Honig narrowed by IDEA 2004 amendments | discipline machine `iaes_placement` branch |

## Obligations supported

- OBL-068 (IEP goals reasonably calculated) — already `verified-against-primary` per the obligations index; **Endrew F.** is the primary anchor.
- OBL-057 (10-school-day cumulative removal threshold) — already verified per 34 CFR §300.530(b)–(c); **Honig** is the controlling judicial precedent backing the rule.
- OBL-058 (manifestation determination) — derives from Honig + IDEA 2004 codification at §300.530(e).
- OBL-060 (stay-put) — already verified per 34 CFR §300.533; **Honig** is the controlling precedent.
- OBL-059 (45-school-day IAES for special circumstances) — Honig's exception narrowing was codified by IDEA 2004 amendments + §300.530(g).

## Cases not extracted in this pass

The corpus inventory also lists Cedar Rapids (1999), Schaffer (2005), Forest Grove (2009), Fry (2017), Perez (2023). They are not load-bearing for the current prototype scope; per-case notes deferred. Cedar Rapids governs related-service "supportive" services; Schaffer governs burden-of-proof at due-process hearings; Forest Grove governs reimbursement for parental private-school placement; Fry governs §504/ADA exhaustion; Perez governs IDEA exhaustion vis-à-vis ADA compensatory damages.
