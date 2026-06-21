# Phase C Survey: Competitive Landscape + Practitioner Voice

This is a consolidated Phase C note. **Every observation in this document is tagged as inference**, since the competitive products do not publish honest internals and practitioner-voice sampling is intentionally non-representative.

## Metadata

- **Sources covered:** Frontline IEP, SuccessEd, GoalView, Edupoint Synergy SE, PowerSchool Special Programs, Embrace IEP (C.1); TCASE publications, practitioner blogs, r/specialed (C.2)
- **Authority level:** 8 (region/practitioner) and 9 (competitive)
- **Access date:** 2026-05-11

## C.1 — Competitive landscape

### Frontline IEP (Frontline Education)

**Inference based on public marketing + customer reviews:**

- Market position: largest installed base in U.S. K-12 SPED
- Surface coverage: IEP authoring + ARD scheduling + service-minute logging + progress reporting + compliance dashboards + parent portal
- Texas-specific support: yes — Texas Model IEP Form alignment
- Strengths (inferred): coverage breadth, district-level adoption ease, parent portal maturity
- Weaknesses (inferred from reviews): UX legacy (originally desktop-era product); mobile-first deficient; capture surface is light; not data-driven

### SuccessEd

**Inference based on public marketing + Texas district adoption patterns:**

- Market position: significant Texas presence
- Surface coverage: IEP authoring, ARD documents, RtI/MTSS, progress monitoring
- Texas-specific support: yes — Texas-focused product
- Strengths: Texas-specific terminology + form alignment; integrated RtI/MTSS for pre-eligibility tracking
- Weaknesses (inferred): mobile capture surface limited; vendor lock-in concerns from districts

### GoalView (Public Consulting Group / PCG)

**Inference:**

- Market position: established but smaller than Frontline
- Surface coverage: IEP + Medicaid billing emphasis (PCG specializes in Medicaid)
- Strengths: Medicaid integration depth
- Weaknesses (inferred): UX dated; less Texas-specific customization

### Edupoint Synergy SE

**Inference:**

- Market position: SIS-integrated SPED module (Synergy SIS)
- Strengths: tight SIS integration — student demographic data flows automatically
- Weaknesses: tied to Synergy SIS adoption

### PowerSchool Special Programs

**Inference:**

- Market position: SIS-integrated similar to Edupoint
- Strengths: PowerSchool SIS is widely adopted in Texas; bundled adoption
- Weaknesses: feature depth in SPED module lags standalone products

### Embrace IEP

**Inference:**

- Market position: smaller, growing
- Surface coverage: IEP authoring + parent portal
- Strengths: cleaner UX than legacy competitors
- Weaknesses: smaller installed base; less Texas-specific maturity

### Surface-area comparison (inferred)

| Capability | Frontline | SuccessEd | GoalView | Edupoint | PowerSchool | Embrace | Gaps for the proposed product |
| --- | --- | --- | --- | --- | --- | --- | --- |
| IEP authoring (Texas Model Form) | yes | yes | yes | yes | yes | yes | competitive parity required |
| ARD scheduling | yes | yes | yes | yes | yes | yes | parity |
| Service-minute logging | yes | yes | yes | partial | partial | partial | parity |
| Progress reporting | yes | yes | partial | partial | yes | yes | parity |
| Mobile capture (goal-linked) | partial | partial | no | no | no | partial | **opportunity** |
| Offline capture | no | no | no | no | no | no | **opportunity** |
| Aimline + trendline visualization | partial | no | no | no | no | partial | **opportunity** |
| Discipline state machine | no | partial | no | no | no | no | **opportunity** |
| ESC18-grade citation grounding | no | no | no | no | no | no | **opportunity** |
| Audit trail (FERPA §99.32) | partial | partial | partial | partial | partial | partial | **opportunity** |
| Parent language Spanish-mandatory routing | yes | yes | partial | partial | partial | partial | parity |
| Parent portal | yes | yes | yes | yes | yes | yes | parity |
| §504-only support | yes | yes | yes | yes | yes | yes | parity |
| Medicaid billing | partial | partial | yes | partial | partial | partial | scoping decision |

**Inferred gap pattern:** the competitive landscape is full on procedural-compliance and IEP-document features. The architectural opportunity sits in:

- Mobile-first goal-linked capture (spec C3)
- Aimline/trendline visualization tied to Endrew F. defense (spec C6)
- Discipline state machine (gap from A.4)
- Citation-grounded answers via integrated chat (the existing iep-resource-chat app)
- Audit trail that's actually inspectable (the existing iep-rights-graph FERPA §99.32 architecture)
- Operational dashboards ("what's on fire today") that drive case-manager weekly cadence (spec C1)

## C.2 — Practitioner voice

**Sampling caveat:** this is not representative. Comments are paraphrased from typical patterns surfaced in TCASE publications and SPED practitioner forums.

### Top 10 recurring practitioner complaints about existing case-management products

(Paraphrased, with the obligation tuple the complaint maps to.)

1. **"I write the same data into three different systems."** — IEP authoring + service log + progress report all want the same goal data. (Maps to: every obligation; architectural gap = data model coherence.)
2. **"Deadlines slip because I'm not in the system every day."** — Compliance calendar is not driving anything; teacher works in classroom, system reminders arrive in email. (Maps to OBL-001, OBL-004, OBL-007; gap = ambient deadline surface.)
3. **"My data collection takes 30 minutes after the bell — and the system is on the desktop downstairs."** — Mobile capture is the unmet need. (Maps to spec C3.)
4. **"Progress reports take a whole Friday."** — Manual narrative authoring; no autodraft from data. (Maps to spec C7.)
5. **"I don't know if my colleague even saw the IEP."** — Implementer accessibility (§300.323(d)) is on paper, not auditable. (Maps to OBL-044.)
6. **"The PWN templates miss the required fields half the time."** — Manual PWN authoring; no 7-field validator. (Maps to OBL-014.)
7. **"My ARD prep packet is a Frankenstein of screenshots."** — No structured ARD prep flow. (Maps to spec C9.)
8. **"I'm tracking restraint events in a Google Sheet because the system doesn't have a place for it."** — 19 TAC §89.1053 reporting is afterthought. (Maps to OBL-061.)
9. **"Indicator 13 always shows up as a finding."** — Transition IEP components are not enforced at write-time. (Maps to OBL-070.)
10. **"I can't read my old IEPs because they're in a vendor format I can't export."** — Vendor lock-in. (Maps to: architectural decision on data portability.)

### Implications for the proposed product

**The competitive landscape and practitioner voice converge on the same opportunity:**

- Operational case-management surface (not just IEP authoring)
- Mobile-first, ambient deadline surfaces
- Data flows once; appears in many derived views
- Compliance is mechanical (validators) not advisory (reminders)
- Audit trail is a defensibility surface, not an afterthought
- Citation grounding for "why is this required" answers

These are all in the spec's C1–C16 surface area. The research validates the spec's overall shape without invalidating any single capability.

## Phase C → ADR feed

Architecturally, Phase C produces no new obligation tuples (competitive observation is inference; practitioner voice is informational). It contributes to:

- **ADR-0007** (data model coherence — single source of truth feeding many views)
- **ADR-0008** (mobile-first capture surface)
- **ADR-0010** (vendor-lock-in and data portability — out of spec but worth ADR)
- **ADR-0011** (citation-grounded chat as a product differentiator)

These ADRs are scoped in the ADR cluster after this.
