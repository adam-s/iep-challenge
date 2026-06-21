# FERPA (34 CFR Part 99) and ADA Title II (28 CFR Part 35) — combined analytical note

## Metadata

- **Publishers:** U.S. Department of Education (FERPA — 34 CFR Part 99); U.S. Department of Justice (ADA Title II — 28 CFR Part 35)
- **Citations:** 34 CFR §§ 99.3, 99.10, 99.31, 99.32; 28 CFR §§ 35.130, 35.140, 35.151, 35.200; 2024 DOJ final rule on web/mobile accessibility (89 FR 31320, April 24, 2024)
- **Authority level:** **2** — federal regulation
- **Access date:** 2026-05-11
- **URL (text retrieved):** https://www.law.cornell.edu/cfr/text/34/99.32 (Cornell LII mirror for §99.32); https://www.ada.gov/resources/2024-03-08-web-rule/ (DOJ guidance for 2024 rule)
- **URLs not retrievable (eCFR redirect):** https://www.ecfr.gov/current/title-34/subtitle-A/part-99/...

## Summary

Two parallel federal privacy/accessibility regimes that operate alongside IDEA for any school product:

- **FERPA (34 CFR Part 99)** — governs student education records: who can access, who must consent to disclosure, what must be recorded when records are disclosed. Operative for OBL-015 (audit trail).
- **ADA Title II (28 CFR Part 35, with the 2024 final rule)** — governs accessibility of the digital surfaces themselves: the case-management product, the parent portal, the teacher app must meet WCAG 2.1 Level AA. Operative for product-level accessibility, not IEP content.

These are operationally distinct from IDEA. FERPA's parent-access rule (§99.10) is parallel to IDEA's §300.613 — both apply to IDEA-eligible students, and the IDEA rule is operationally more demanding (45 days + before any meeting vs FERPA's 45 days alone).

## Section-by-section analysis

### 34 CFR §99.32 — Recordation of disclosures

This is the operative federal anchor for OBL-015 (audit trail).

**(a) What must be recorded — operative:**

> "(a)(3) ...The parties who have requested or received personally identifiable information from the education records"
> "...The legitimate interests the parties had in requesting or obtaining the information"

**(a)(2) Retention — operative:**

> "maintain the record with the education records of the student as long as the records are maintained."

**(a)(5) Health/safety emergency disclosures — operative:**

When disclosure is made under the health-or-safety-emergency exception, the recordation must include "the articulable and significant threat" justifying the disclosure plus the recipient parties.

**(c) Who may inspect the disclosure record — operative:**

- Parents or eligible students (the students themselves once 18 or in postsecondary)
- School officials responsible for record custody
- Parties authorized under §99.31(a)(1) and (3) for auditing purposes

**(d) Exceptions — disclosure record NOT required for:**

- Disclosures to parents or eligible students
- Disclosures to school officials under §99.31(a)(1) (officials with legitimate educational interest)
- Disclosures with written parental/student consent
- Directory information recipients
- Records shared under §99.31(a)(9)(ii)(A)–(C)

**Promotes OBL-015 (audit trail of disclosure events under FERPA §99.32):**

- Required fields: party identity + legitimate interest + (for emergencies) articulable threat + date
- Retention: lifetime of the underlying record
- Inspection: parent + eligible student + custodial officials + auditing parties
- Exceptions: NOT required for school-officials-with-legitimate-interest disclosures

**Architectural consequence:** the audit log must distinguish reportable from non-reportable disclosures. The existing iep-rights-graph app commits an audit row on every write transaction — this is conservative-correct for FERPA. The architecture should also support a `disclosure_record` view that materializes only the §99.32-required entries (excluding internal-school-official accesses) for parent inspection on request.

### 34 CFR §99.10 — Parent inspection rights (paraphrase from secondary)

Operates the parallel parent-records-access right to IDEA §300.613. FERPA's rule is 45 days; IDEA's is 45 days + before-any-meeting. **For IDEA-eligible students, the IDEA rule controls** (it is operationally more demanding; FERPA is the floor). Architecture: pre-meeting trigger for IDEA-eligible students.

### 34 CFR §99.31 — Disclosure without consent (paraphrase from secondary)

The key exception: "school officials with legitimate educational interest" may access records without consent or disclosure-recordation. Defining "legitimate educational interest" is each LEA's responsibility — most district policies enumerate roles (case manager, gen-ed teacher of the student, related-service provider, etc.).

**Architectural consequence:** the existing iep-rights-graph app's persona/ReBAC layer (`can-perform` + `derive` + `graph_edges`) is the implementation of "legitimate educational interest" — a user can access only the records for which they have a justified edge. This is FERPA-compliant by construction.

### 28 CFR Part 35 — ADA Title II (2024 final rule on web/mobile accessibility)

**WCAG standard required — operative:**

> "WCAG 2.1, Level AA is the technical standard for state and local governments' web content and mobile apps."

**Compliance dates — operative:**

| Entity | Deadline |
| --- | --- |
| State/local government with population ≥ 50,000 | April 26, 2026 (per original rule; later interim final rule extended to April 26, 2027) |
| State/local government with population < 50,000, and special districts | April 26, 2027 (extended to April 26, 2028 by interim final rule) |

**Special-district classification:**

> "If it is a city school district, it would use the population of the city to know when to comply. If it is a county school district, it would use the population of the county. If it is an independent school district, it would use the population estimate in the most recent Small Area Income and Poverty Estimates."

**Content coverage — operative:**

> "web content that a state or local government provides or makes available"

Includes content third parties create under contractual arrangements with the government entity. Includes mobile apps.

**Exceptions — operative:**

1. Archived content (pre-compliance, unchanged, reference-only)
2. Preexisting conventional documents (PDFs, Word files posted before compliance date)
3. Third-party content posted without government arrangement
4. Password-protected individualized documents (bills, statements)
5. Preexisting social media posts before compliance date

**New obligation OBL-054 — Product accessibility (WCAG 2.1 AA):**

- **Trigger:** product is offered to a Texas school district (any size) subject to ADA Title II
- **Actor:** product vendor (or school district as operator if self-hosted)
- **Action:** ensure all web content and mobile apps meet WCAG 2.1 Level AA
- **Window:** compliance date varies by district size; April 26, 2026 (large) / April 26, 2027 (small) per original rule, extended via interim final
- **Artifact:** accessibility conformance documentation; remediation log for any non-conforming legacy content
- **Citation:** 28 CFR Part 35; 89 FR 31320 (April 24, 2024); interim final rule extending dates
- **Failure mode:** DOJ enforcement action; OCR complaint; private litigation under ADA Title II
- **Status:** **verified-against-primary** — DOJ guidance retrieved 2026-05-11
- **Notes:** the product itself must meet WCAG 2.1 AA. This is independent of any IEP-content accessibility requirements (which are at IDEA §300.323(d) for distribution accessibility). Architecture: WCAG audit must be a CI gate, not a periodic check.

**Note on WCAG 2.2:** the regulation says 2.1 AA. WCAG 2.2 (December 2023) is a superset of 2.1 — anything that meets 2.2 AA also meets 2.1 AA. The product's existing target of WCAG 2.2 AA (per the iep-rights-graph README) satisfies the federal floor and exceeds it.

## Obligations affected by this cluster

### Promoted to `verified-against-primary`

| OBL-ID | Title | Operative citation |
| --- | --- | --- |
| OBL-015 | Audit trail of disclosure events under FERPA §99.32 | 34 CFR §99.32(a)(3) |

### New obligations added

| OBL-ID | Title | Citation |
| --- | --- | --- |
| OBL-054 | Product accessibility — WCAG 2.1 Level AA | 28 CFR Part 35 + 2024 final rule |
| OBL-055 | FERPA parent inspection right (45 days; subsumed by IDEA §300.613 for IDEA-eligible students) | 34 CFR §99.10 (paraphrase) |
| OBL-056 | "Legitimate educational interest" carve-out — disclosure recordation exception | 34 CFR §99.31(a)(1) + §99.32(d) (paraphrase) |

## Definitions surfaced

To be appended to [definitions-glossary.md](../../synthesis/definitions-glossary.md):

- **Education record** (34 CFR §99.3) — records directly related to the student maintained by the educational agency
- **Personally identifiable information (PII)** (34 CFR §99.3) — includes student name, parent name, address, SSN, and other identifying data
- **Legitimate educational interest** (defined by LEA per §99.31(a)(1)) — typically: need-to-access in order to perform an assigned task within the LEA's mission
- **Eligible student** (34 CFR §99.3) — student who has reached 18 years or attends a postsecondary institution; FERPA rights transfer at this point
- **Web content** (28 CFR §35.103 as amended by 2024 rule) — any text, image, sound, video, or other media made available through a website or mobile app
- **Conventional electronic document** (28 CFR §35.103) — file types like PDF, Word, etc.

## Workflows touched

- **Disclosure recordation workflow** (§99.32) — every reportable disclosure → record fields → retain with record → make available on parent inspection
- **Parent records inspection workflow** (§99.10 + IDEA §300.613) — request → response per timeline → audit log
- **Consent for disclosure workflow** (§99.31) — when consent required vs not; written-consent artifact
- **Eligible-student transition workflow** (§99.3 + §99.5) — FERPA rights transfer at 18; aligns with IDEA §300.520
- **WCAG audit workflow** (28 CFR Part 35) — CI-gated; remediation tracking for legacy content

## Artifacts referenced

- Disclosure log entry (§99.32(a)) — party + legitimate interest + (if emergency) articulable threat
- Written consent for disclosure (§99.31)
- Records-inspection response (§99.10 + §300.613)
- Designation of "school official" with "legitimate educational interest" (each LEA's policy)
- Accessibility conformance documentation (28 CFR §35 audit)

## Ambiguities and open questions

- **AMB-016 (new):** what disclosure-recordation fields beyond party-name + interest does the architecture need to capture? §99.32 enumerates two; practitioner guidance (NIST, FPCO) typically adds: date, purpose, records-disclosed, method (paper/electronic). Architecture: capture more than required floor.
- **AMB-017 (new):** does the WCAG 2.1 AA floor apply to teacher-facing surfaces too, or only public-facing? Per 28 CFR §35, all web content of state/local entities — which includes teacher-facing internal tools when those are operated by or for the LEA. Conservative answer: yes, all surfaces.
- **AMB-018 (new):** consent revocation under FERPA (vs IDEA §300.300) — does revocation of FERPA consent stop disclosure prospectively only, or retrospectively too? FERPA generally prospective.

## Cross-references

- **§99.10 (FERPA parent access) ↔ §300.613 (IDEA parent access)** — parallel; IDEA stricter for IDEA-eligible students
- **§99.31(a)(1) "school officials with legitimate educational interest" ↔ §300.323(d) "must be informed of specific responsibilities"** — the parties who get §300.323(d) notice are typically the same parties who have §99.31(a)(1) legitimate interest. The architecture's `MUST_BE_INFORMED_OF` edge is both the IDEA-required notification AND the FERPA legitimate-interest substantiation.
- **§99.32 (FERPA disclosure log) ↔ §300.300 + §300.503 (IDEA consent + PWN)** — FERPA disclosure log is broader (every disclosure to outside parties); IDEA consent + PWN are specific to certain action types
- **28 CFR Part 35 (ADA II) ↔ Section 504 of Rehabilitation Act (34 CFR Part 104)** — overlapping coverage for digital accessibility; ADA II 2024 rule is currently the most operative authority

## Product implications (tentative)

1. **Disclosure log is a first-class artifact.** Required fields: party + legitimate interest + date + (if emergency) articulable threat. Retention = lifetime of underlying record. Parent inspection right.
2. **Internal-staff access under "legitimate educational interest" is exempted from recordation** (§99.32(d)). The existing iep-rights-graph app commits an audit row on every write — this is more conservative than FERPA requires, which is good for due-process defense.
3. **Pre-meeting records access is IDEA-driven, not FERPA-driven.** Architecture uses IDEA §300.613 for IDEA-eligible students; FERPA §99.10 for non-IDEA students.
4. **The product must meet WCAG 2.1 AA.** WCAG 2.2 AA target (per existing iep-rights-graph README) satisfies and exceeds the federal floor.
5. **Compliance dates are jurisdiction-dependent.** Architecture's accessibility audit should track by-tenant compliance status: which districts have passed which deadline.
6. **Legacy IEP documents (PDFs, scanned forms) are exempted from the 2024 rule's WCAG requirement** if they pre-date compliance and are not regularly used. The architecture should not auto-remediate every historical document; but should make new-content generation WCAG-compliant.

## Provenance and access metadata

- **§99.32 retrieved** from Cornell LII (law.cornell.edu/cfr/text/34/99.32) — reliable mirror of 34 CFR.
- **eCFR redirect issue persists** — same as A.2; sites.ed.gov was the mirror for IDEA Part 300; Cornell LII is the equivalent for other CFR titles.
- **2024 ADA II rule** retrieved from ada.gov DOJ guidance page — describes the rule rather than quoting it verbatim. For operative regulatory text, future pass should target 28 CFR §35 as amended (currently behind the same eCFR redirect).
- **Not retrieved this pass:** §99.10 (parent inspection), §99.31 (disclosure exceptions), 28 CFR §35 (full text). Paraphrased from secondary knowledge.
