# Competitor Gap Analysis — Commercial IEP / Special-Education Case-Management Systems

Scope: TIENET (PCG / Maximus), SuccessEd, Frontline IEP (formerly IEP Direct / Enrich / Excent), PowerSchool Special Programs (formerly IEPPlus / SunGard / Spec. Programs+), Embrace IEP (EmbraceEducation).

This document is internal product-design input. It captures citable complaints and observable structural weaknesses — not editorial opinion. Where a claim is not citable, it is labeled as inference from the cited primary material.

> **Reality-check (2026-05-28).** This is a *market/backlog* doc, not a status doc — it has no "we shipped X" claims to drift. Two caveats for the reader: (1) the competitor citations are dated (2011–2023 sources; the NYC/SESIS material is the oldest) — vendors may have closed gaps since, so treat specific feature-absence claims as "as last observed." (2) Most gaps named here (first-class state machine, body-on-signature-surface for parents, parent portal, citation grounding, version-history UI, per-state form library) **remain genuinely unbuilt in plugin2** — so this stays a valid target list. The gap we *have* closed is the state-machine one: IEP/eval/eligibility lifecycles are first-class xstate machines, not forms (see [foundation-hardening.md](./foundation-hardening.md) §4a). Current engineering direction lives in [foundation-hardening.md](./foundation-hardening.md).

---

## 1. TIENET (PCG / Maximus)

TIENET is the longest-tenured of the five and is the codebase that became **SESIS** (Special Education Student Information System) in the New York City DOE — the largest single deployment of any IEP system in the US, and the most heavily documented.

### Persona workflows (as deployed in NYC SESIS, the canonical large-scale instance)

- **Case Manager.** Cascading drop-down menus drive every form. A single service-minutes entry (date, duration, student, location) requires navigating "a maze of drop-down menus" with no flat data-entry surface ([Chalkbeat 2021](https://www.chalkbeat.org/newyork/2021/10/8/22716822/sesis-special-education-nyc-schools-experis/)). One teacher logged 41 error messages in two hours; the errors typically erased prior input.
- **Parent/Family.** No first-class family-facing surface; parents receive PDFs through email or the SIS parent portal. Translation is district-provisioned, not built in. The PCG marketing PDF on translation acknowledges that "instant translation" is a 2020s add-on, not a core capability ([PCG Translation and IEPs](https://www.edplan.com/documents/PCG_Translation%20and%20IEPs.pdf)).
- **Evaluator / School Psychologist.** Evaluations are forms, not a pipeline. There is no first-class state machine for `referred → consented → in_progress → eligibility_determined → IEP_drafted`; the "state" is which forms have been saved.
- **SPED Teacher.** Service-minutes capture is the daily friction. Teachers spent "hours navigating a maze of drop-down menus — inputting data such as whether they met with a student and for how long — only to experience error messages that erased their answers" ([Chalkbeat 2021](https://www.chalkbeat.org/newyork/2021/10/8/22716822/sesis-special-education-nyc-schools-experis/)).
- **Administrator.** Rollups exist as report-writer queries against the form store; there is no normalized compliance ledger. The arbitrator-ordered $38M in teacher overtime stems from exactly this — admins could not see who was behind on documentation without the documentation already being entered.

### Documented complaints

- **800,000 errors/day** at peak ([Chalkbeat 2021](https://www.chalkbeat.org/newyork/2021/10/8/22716822/sesis-special-education-nyc-schools-experis/)).
- **$373M in lost Medicaid reimbursements** 2012–2015, traced by the NYC IBO to SESIS data-entry failures ([Chalkbeat 2021](https://www.chalkbeat.org/newyork/2021/10/8/22716822/sesis-special-education-nyc-schools-experis/)).
- **Letitia James lawsuit** alleging SESIS caused children to miss services ([Chalkbeat 2021](https://www.chalkbeat.org/newyork/2021/10/8/22716822/sesis-special-education-nyc-schools-experis/)).
- **$43M replacement contract** (Experis) approved in 2021 because the original system could not be repaired ([Chalkbeat 2021](https://www.chalkbeat.org/newyork/2021/10/8/22716822/sesis-special-education-nyc-schools-experis/)).
- **Not designed for NYC.** SESIS was "a repurposing of an existing software package called TIENET — a system that Maximus had already implemented in the Chicago school system" ([Chalkbeat 2011](https://ny.chalkbeat.org/2011/11/29/21109765/report-links-sesis-struggles-and-doe-s-contracting-practices)) — a per-state customization model applied to a system never architected for it.
- **Integration failure.** "SESIS is incompatible with other city databases, including those that track what classrooms students are actually enrolled in" ([Chalkbeat 2021](https://www.chalkbeat.org/newyork/2021/10/8/22716822/sesis-special-education-nyc-schools-experis/)).

### Workflows TIENET does well

- **State-form coverage breadth.** PCG has built or co-built state forms for >20 states; if a district moves *within* a supported state, the form library is in place.
- **Medicaid billing extraction.** When data is entered correctly, the Medicaid extract is comprehensive — the $373M shortfall was a data-capture failure, not a billing-logic failure.

### Pricing / lock-in

- NYC contract: **$130M development + $43M Experis replacement** ([Chalkbeat 2021](https://www.chalkbeat.org/newyork/2021/10/8/22716822/sesis-special-education-nyc-schools-experis/)). Smaller-district per-seat pricing is not public.
- Lock-in: per-state form library — the moment a district commits, the cost of re-keying historical IEPs into a competitor is what holds them.

### Structural weakness

**Forms-first, not workflow-first.** TIENET models the IEP as a tree of forms with cascading drop-downs. There is no state machine that owns "this evaluation is in `consent_pending`," no normalized compliance ledger, and no separation between *the document body* and *the action of binding it*. Errors that erase work and a $79M-then-$130M system that "wasn't even tailor-made for the city schools" ([Chalkbeat 2021](https://www.chalkbeat.org/newyork/2021/10/8/22716822/sesis-special-education-nyc-schools-experis/)) are the downstream consequence.

---

## 2. SuccessEd

Smaller-footprint vendor, strongest in Texas. Ships modules for special-ed, §504, dyslexia, RTI/MTSS, Medicaid, ELL, behavior ([SuccessEd](https://www.successed.net/)).

### Persona workflows

- **Case Manager.** Module-per-program — separate apps for IEP, §504, dyslexia. Compliance tracking is reported by district directors as the headline selling point ([SuccessEd](https://www.successed.net/)).
- **Parent/Family.** Family-facing surface is thin in public docs. The vendor pitch is district-side ("Software Built by Educators for Educators"), not family-side.
- **Evaluator.** Eval is one module among many; same forms-style data capture.
- **SPED Teacher.** Service capture flows through a separate logging module; details depend on which modules the district has licensed.
- **Administrator.** Customer-service responsiveness is the recurring positive testimonial: "The reason we considered a change was because of customer service, and customer service is the main reason we partnered with SuccessEd" ([SuccessEd](https://www.successed.net/)).

### Documented complaints

Public review volume is thin (G2 page exists but search did not surface a corpus of critical reviews — [SuccessEd G2](https://www.g2.com/products/successed/reviews)). The structural complaints documented for the category as a whole — module silos, duplicate entry, per-state form fragility — apply on inspection but are not individually cited for SuccessEd.

### Workflows SuccessEd does well

- **Customer service responsiveness** — repeated theme across vendor-published testimonials.
- **Compliance tracking** is the marketed strength.

### Pricing / lock-in

Not public. Module licensing is the apparent lock-in surface — districts that license IEP + §504 + Medicaid have three contracts to unwind.

### Structural weakness

**Module-per-program silo.** Special-ed, §504, dyslexia, RTI/MTSS, ELL, Medicaid each ship as a separate module ([SuccessEd](https://www.successed.net/)). A student who is dual-identified (IEP + §504; or IEP + ELL) lives in two systems with no shared identity layer visible from the marketing material. This is the classic duplicate-data-entry source.

---

## 3. Frontline IEP (formerly IEP Direct / Enrich / Excent)

Frontline Education's special-programs suite — acquired and merged from multiple legacy products (IEP Direct in the Northeast, Enrich elsewhere, Excent in some Western states).

### Persona workflows

- **Case Manager.** "The compliance button" is the loved feature — surfaces what is missing from a required IEP element before finalization ([G2 search snippet](https://www.g2.com/products/frontline-special-education-management-software/reviews) via [Frontline](https://www.frontlineeducation.com/special-programs/special-ed-software/iep-management/)). Real-time co-editing is *not* supported: "users found it inconvenient to use Frontline IEP if someone else was also working on an IEP, as access to sections was restricted until the other person logged out" ([G2 snippet](https://www.g2.com/products/frontline-special-education-management-software/reviews)).
- **Parent/Family.** **Collaboration Portal** — documents are shared via secure email link; parents open, review, sign, submit; "once submitted, a signed copy can be downloaded, reviewed and saved" ([Frontline Collaboration Portal FAQs](https://help.frontlinek12.com/Documents/SEIIEPDirect/Collaboration_Portal_FAQs.pdf)). Crucially: the portal "does not replace the Parent Portal that some districts may have through their SMS/SIS systems" — so parents may have **two portals**, one for grades and one for IEP signatures.
- **Evaluator.** IEP and evaluation forms are state-specific; "state- and district-aligned regulations and workflows" is the marketed strength ([Fullmind review](https://www.fullmindlearning.com/blog/frontline-iep-review)).
- **SPED Teacher.** Easy to navigate per reviews: "easy to navigate and sections are clearly outlined… very easy to navigate for users unfamiliar with writing IEPs" ([IEP Direct training material via G2 search](https://www.g2crowd.com/products/frontline-iep/reviews)).
- **Administrator.** Robust reporting is the marketed strength ([Fullmind review](https://www.fullmindlearning.com/blog/frontline-iep-review)).

### Documented complaints

- **Single-editor lock.** Concurrent edit blocked at the section level ([G2](https://www.g2.com/products/frontline-special-education-management-software/reviews)).
- **Cross-product duplicate entry.** "Products in the Frontline suite do not talk to each other and data entered in one product has to be re-entered in another" ([G2 snippet](https://www.g2.com/products/frontline-special-education-management-software/reviews)) — relevant when a district licenses Frontline Special Ed + Frontline Absence + Frontline Professional Growth.
- **Slow response time** intermittently reported ([G2](https://www.g2.com/products/frontline-special-education-management-software/reviews)).
- **Document-formatting restrictions.** "Restrictions on IEP document content and formatting" and "document replacement difficulties" ([Fullmind review](https://www.fullmindlearning.com/blog/frontline-iep-review)).
- **Steep learning curve, opaque pricing, 12-month contracts with no early termination** ([Fullmind review](https://www.fullmindlearning.com/blog/frontline-iep-review)).

### Workflows Frontline does well

- **Validation-at-entry / compliance button** — actively flags missing required elements before the IEP is finalized ([Frontline](https://www.frontlineeducation.com/special-programs/special-ed-software/iep-management/)).
- **Per-state form library** maturity (Frontline absorbed IEP Direct's NY/NJ/CT specialization).
- **Collaboration Portal e-signature flow** — parent receives a link, sees the document, signs, returns; the document body is visible *on the same surface as the signature* ([Frontline Collaboration Portal FAQs](https://help.frontlinek12.com/Documents/SEIIEPDirect/Collaboration_Portal_FAQs.pdf)). This is the only competitor of the five with a documented "body-on-the-same-page-as-the-commit" flow for parents, and it's worth not regressing on.

### Pricing / lock-in

- No published pricing; quotes are custom ([Fullmind review](https://www.fullmindlearning.com/blog/frontline-iep-review)).
- 12-month contract, no early termination ([Fullmind review](https://www.fullmindlearning.com/blog/frontline-iep-review)).
- Lock-in across the Frontline suite: HR, Absence, Professional Growth, Special Ed share branding but not data ([G2 snippet](https://www.g2.com/products/frontline-special-education-management-software/reviews)) — districts that bought "the Frontline stack" can't easily replace just one piece without losing the integration discount.

### Structural weakness

**Acquisition-stitched product family with no shared data layer.** Frontline IEP is the integration of IEP Direct + Enrich + Excent + the broader Frontline suite. The "products do not talk to each other" complaint is the architectural reality showing through the seams. The Collaboration Portal *not replacing* the SIS Parent Portal is the same problem from the parent's side: families end up with multiple logins for one child because the underlying systems were never unified.

---

## 4. PowerSchool Special Programs (formerly IEPPlus / SunGard / Spec.+)

PowerSchool acquired IEPPlus from SunGard / FIS and rebranded it under the Special Programs name; it now sits inside the broader PowerSchool SIS ecosystem.

### Persona workflows

- **Case Manager.** Quick-search and favorites are the praised additions in the post-rebrand UI ([Alabama Achieves PSSP Part 2 PDF](https://www.alabamaachieves.org/wp-content/uploads/2021/07/Special-Programs-End-Users-Experience-Part-2-Agenda.pdf)).
- **Parent/Family.** Dedicated Parent Portal: "parents and guardians can access their student's documentation no matter where they are and regardless of reading level and/or language preference" ([PowerSchool](https://www.powerschool.com/community-support/parent-student-resource-center/), [Special Programs Parent Portal docs](https://sp-programs.powerschool-docs.com/special-programs-parent-portal/latest/)). Negative reports: "forms appear incomplete when they're actually finished, making it unclear what needs to be done" (search snippet from [PowerSchool Special Programs G2](https://www.g2.com/products/powerschool-special-programs/reviews)).
- **Evaluator.** Evaluation pipeline lives inside Special Programs; integrates with PowerSchool SIS for demographics.
- **SPED Teacher.** "Integration of special education documents… simplifies collaboration among educators" praised; "frequent technical issues, such as system crashes and slow performance" reported ([PSSP G2 search snippet](https://www.g2.com/products/powerschool-special-programs/reviews)).
- **Administrator.** SIS-integrated rollups are the structural advantage; documentation and report-writing are explicit training tracks ([Alabama Achieves PSSP Part 1 PDF](https://www.alabamaachieves.org/wp-content/uploads/2021/07/Special-Programs-End-Users-Experience-Part-1-Agenda.pdf)).

### Documented complaints

- **"Completely horrific to use"** — reviewer quote on G2 ([PSSP G2 snippet](https://www.g2.com/products/powerschool-special-programs/reviews)).
- **Customization expensive and slow.** Reviewer reported "customizing documents can be expensive (over $40,000) and difficult to edit without coding knowledge" and "waiting 4 months for a response from the vendor on customized document requests" ([PSSP G2 snippet](https://www.g2.com/products/powerschool-special-programs/reviews)).
- **Parent portal status ambiguity.** "Parents have reported issues with unclear status indicators — forms appear incomplete when they're actually finished, making it unclear what needs to be done" ([PSSP G2 snippet](https://www.g2.com/products/powerschool-special-programs/reviews)).
- **System crashes / slow performance** ([PSSP G2 snippet](https://www.g2.com/products/powerschool-special-programs/reviews)).
- **IEP doesn't blend with eSchoolPlus.** "The IEP writing system doesn't blend well with the overall design" — symptom of the IEPPlus acquisition not being fully reskinned into the PowerSchool design language ([PowerSchool eSchoolPlus G2 snippet](https://www.g2.com/products/powerschool-powerschool-eschoolplus/reviews)).

### Workflows PowerSchool does well

- **SIS-side integration.** Demographics, schedules, attendance flow into Special Programs without re-entry — the structural payoff of the acquisition.
- **Per-state product variants.** PowerSchool ships and maintains state-branded variants (Alabama, Colorado, DC, Indiana, etc. — see the `special-programs-al`, `special-programs-co`, `special-programs-in`, `special-programs-dc` doc subtrees at [sp-programs.powerschool-docs.com](https://sp-programs.powerschool-docs.com/)).
- **AI-assisted drafting** is in the product pitch ([PowerSchool](https://www.powerschool.com/products/student-information/special-programs/)) — claim, not verifiable from public reviews.

### Pricing / lock-in

- Not public ([Fullmind review](https://www.fullmindlearning.com/blog/frontline-iep-review) reports the same of all category vendors; PowerSchool confirmed via the G2 listing).
- One reviewer cited **$40K+ document-customization charges** ([PSSP G2 snippet](https://www.g2.com/products/powerschool-special-programs/reviews)) — direct evidence of the custom-form fee model.
- SIS lock-in: replacing PowerSchool Special Programs without replacing PowerSchool SIS forces a custom integration on the next vendor.

### Structural weakness

**IEP system bolted onto an SIS, not designed as a state machine.** The Special Programs module inherits IEPPlus's form-tree architecture and inherits PowerSchool's SIS-record model. The "forms appear incomplete when they're actually finished" parent complaint is what happens when "completed-ness" is a derived attribute of form-field nullability rather than a first-class state. The $40K custom-form charge and the four-month customization turnaround are evidence that the form layer is district-specific code, not configuration. Per-state product variants are the lock-in surface — moving a district from `special-programs-al` to `special-programs-co` is a re-implementation, not a deploy.

---

## 5. Embrace IEP (EmbraceEducation)

Smaller-footprint vendor pitched as a unified IEP / §504 / Medicaid / RTI / teacher-eval platform ([EmbraceEducation](https://www.embraceeducation.com/)).

### Persona workflows

- **Case Manager.** Web-based, "very user-friendly, and with proper training, anyone can use it" per reviewer ([Embrace G2](https://www.g2.com/products/embrace/reviews)).
- **Parent/Family.** Not detailed in public reviews; family-facing surface is not the marketed strength.
- **Evaluator.** "PowerIEP clearly shows when a student's next 3-year evaluation is due" — surfaced as a praised feature ([Embrace G2](https://www.g2.com/products/embrace/reviews)).
- **SPED Teacher.** Concurrent-editing limit is the headline friction: "more than one person can't be on the same page simultaneously, which often hinders collaboration when teams work on the IEP together" ([Embrace G2](https://www.g2.com/products/embrace/reviews)). Vendor marketing claims simultaneous *field-level* edit ([EmbraceIEP](https://www.embraceeducation.com/iep-software/)); G2 reviewer experience contradicts.
- **Administrator.** Automatic calculation of service-environment percentages and state-reporting alignment is the marketed strength ([SourceForge](https://sourceforge.net/software/product/EmbraceIEP/)).

### Documented complaints

- **Single-editor-per-page lock** ([Embrace G2](https://www.g2.com/products/embrace/reviews)).
- **State funding disparity** — reviewer in Illinois noted "ISBE giving millions of dollars to private contractors to develop an IEP system that no one in the state uses," forcing districts to pay Embrace out of district funds ([Embrace G2](https://www.g2.com/products/embrace/reviews)) — not a software complaint per se, but a structural lock-in note.

### Workflows Embrace does well

- **Reevaluation tickler** (3-year due-date surfacing) — explicitly praised ([Embrace G2](https://www.g2.com/products/embrace/reviews)).
- **Customer service responsiveness** — repeated praise ([Embrace G2](https://www.g2.com/products/embrace/reviews)).
- **Service-environment percentage auto-calculation** ([SourceForge](https://sourceforge.net/software/product/EmbraceIEP/)).

### Pricing / lock-in

Not public. District-funded in Illinois because of state-funding misalignment ([Embrace G2](https://www.g2.com/products/embrace/reviews)).

### Structural weakness

**Concurrent-editing model contradicts the multi-disciplinary nature of an IEP meeting.** An IEP is authored by a team in the room; a single-editor lock at page or field granularity forces sequential editing of a fundamentally concurrent artifact. Vendor marketing and reviewer experience diverge — suggesting the concurrent-edit claim is true at field granularity but not at section or page granularity.

---

## 6. Common gaps every product shares

These are the failure modes that show up in **every** vendor's review corpus or are observable from public documentation. Each is a target for our own design to beat.

1. **Forms-first architecture, no first-class state machine.** None of the five expose a normalized lifecycle (`referred → consented → in_progress → eligibility_determined → IEP_drafted → IEP_signed → in_effect → reeval_due`) as a first-class object. State is inferred from which forms have been saved. TIENET/SESIS, PowerSchool Special Programs, and Embrace are the most explicit cases.

2. **Compliance tracking is a report-writer query, not a ledger.** Loss of $373M in NYC Medicaid reimbursements ([Chalkbeat 2021](https://www.chalkbeat.org/newyork/2021/10/8/22716822/sesis-special-education-nyc-schools-experis/)) is the canonical example. PowerSchool's "forms appear incomplete when they're actually finished" parent complaint ([PSSP G2 snippet](https://www.g2.com/products/powerschool-special-programs/reviews)) is the same failure mode from the family side. Without a normalized ledger, *both* the case worker and the administrator are guessing.

3. **Per-state form library is the lock-in surface, and customization is expensive.** PowerSchool: $40K+ per custom document; 4-month vendor turnaround ([PSSP G2 snippet](https://www.g2.com/products/powerschool-special-programs/reviews)). PCG: per-state library, not portable. Frontline: state-specific workflow library, opaque pricing, 12-month no-early-termination contracts ([Fullmind review](https://www.fullmindlearning.com/blog/frontline-iep-review)).

4. **Family-facing surface is a downstream afterthought.** Frontline's Collaboration Portal is the most credible parent-side affordance and even it explicitly does not replace the SIS Parent Portal ([Frontline Collaboration Portal FAQs](https://help.frontlinek12.com/Documents/SEIIEPDirect/Collaboration_Portal_FAQs.pdf)) — families end up with two logins. PCG's translation capability is a 2020s add-on ([PCG Translation PDF](https://www.edplan.com/documents/PCG_Translation%20and%20IEPs.pdf)). EdSource documented "monthslong waits and faulty or incomplete translations" of IEP documents in California — including a parent who unknowingly signed consent eliminating speech services for her non-verbal child with autism ([EdSource 2023](https://edsource.org/2023/immigrant-parents-report-faulty-slow-translation-of-special-education-documents/700531)). None of the five ships first-class plain-language summaries.

5. **Concurrent collaboration is broken across the category.** Frontline locks at section granularity ([G2](https://www.g2.com/products/frontline-special-education-management-software/reviews)); Embrace locks at page granularity per G2 reviewer ([Embrace G2](https://www.g2.com/products/embrace/reviews)); TIENET/SESIS error-erases on conflict ([Chalkbeat 2021](https://www.chalkbeat.org/newyork/2021/10/8/22716822/sesis-special-education-nyc-schools-experis/)). An IEP meeting is concurrent by design; the software is not.

6. **Cross-module duplicate entry.** Frontline ("products do not talk to each other" — [G2](https://www.g2.com/products/frontline-special-education-management-software/reviews)); SuccessEd's module-per-program architecture; the canonical SESIS finding that incompatibility with adjacent SIS databases prevented accurate enrollment-ratio tracking ([Chalkbeat 2021](https://www.chalkbeat.org/newyork/2021/10/8/22716822/sesis-special-education-nyc-schools-experis/)).

7. **No citation grounding.** None of the five publicly documents per-suggestion source attribution. When the software says "this PWN requires X," there is no surfaced citation back to a regulation, a state form requirement, or the district's policy doc. The risk class — confident wrong answer landing in a child's plan — is exactly what the CLAUDE.md ethics commitment in our own repo names.

8. **Binding-action surfaces decoupled from document body.** Inferred from the category, citably verified for Frontline only in the *positive* direction: Frontline's Collaboration Portal renders the document body on the same surface as the parent's e-signature ([Frontline Collaboration Portal FAQs](https://help.frontlinek12.com/Documents/SEIIEPDirect/Collaboration_Portal_FAQs.pdf)). For the other four, public docs do not establish that "sign" / "submit" / "send" buttons are colocated with the body being bound. TIENET/SESIS's drop-down-driven service capture and PowerSchool's "forms appear incomplete when they're actually finished" parent complaint ([PSSP G2 snippet](https://www.g2.com/products/powerschool-special-programs/reviews)) suggest the opposite — the surface that fires the action does not always show the body.

9. **Mobile / tablet usability is not the design center.** All five are web-based; none ships a credible classroom-tablet experience for service-minute capture as a primary surface. The SESIS service-capture friction ([Chalkbeat 2021](https://www.chalkbeat.org/newyork/2021/10/8/22716822/sesis-special-education-nyc-schools-experis/)) is what daily desktop-form data entry costs the SPED teacher.

10. **Audit logs are present but version history is shallow.** No public review surfaces a "click here to see the IEP as it was on the day Pat signed it" affordance. This is the failure mode that makes due-process exposure expensive and slow to defend.

---

## 7. Things at least one competitor does well — do not regress on these

These are the patterns we *must* match or exceed. Naming them here so they show up in design review.

1. **Validation-at-entry / compliance button — Frontline.** Surfaces missing required elements before finalization ([Frontline](https://www.frontlineeducation.com/special-programs/special-ed-software/iep-management/)). Our equivalent is the state-machine guard + UI gate alignment from `enforcement-map.md`; the user-facing affordance must be at least as visible as Frontline's "compliance button."

2. **Body-on-the-same-surface-as-signature for parents — Frontline Collaboration Portal.** Document body rendered, parent signs in the same surface, signed copy persisted ([Frontline Collaboration Portal FAQs](https://help.frontlinek12.com/Documents/SEIIEPDirect/Collaboration_Portal_FAQs.pdf)). Matches our existing MANDATORY rule in CLAUDE.md ("never ship a binding-action button on a surface that doesn't show the body"). Frontline got this right for the parent flow; we must not ship a worse version.

3. **Reevaluation tickler — Embrace.** "PowerIEP clearly shows when a student's next 3-year evaluation is due" ([Embrace G2](https://www.g2.com/products/embrace/reviews)). Our evaluator surface needs an unmissable 3-year-due indicator.

4. **SIS-integrated rollups — PowerSchool.** Demographics, schedules, attendance flow without re-entry ([Alabama Achieves PSSP Part 1 PDF](https://www.alabamaachieves.org/wp-content/uploads/2021/07/Special-Programs-End-Users-Experience-Part-1-Agenda.pdf)). Our unified-data-layer story must be at least this seamless.

5. **Quick-search + favorites for case-managers — PowerSchool (post-rebrand).** Specifically praised in Alabama statewide rollout ([Alabama Achieves PSSP Part 2 PDF](https://www.alabamaachieves.org/wp-content/uploads/2021/07/Special-Programs-End-Users-Experience-Part-2-Agenda.pdf)). Casey Liu needs a one-keystroke search and a pinned-students surface.

6. **Per-state form-library breadth — TIENET/PCG and Frontline.** They are bad at customization economics but good at coverage. We need a configuration-not-code path to per-state form variation that does not become PowerSchool's $40K-per-form lock-in ([PSSP G2 snippet](https://www.g2.com/products/powerschool-special-programs/reviews)).

7. **Customer-service responsiveness — SuccessEd and Embrace.** Both vendors' positive reviews cluster around responsiveness ([SuccessEd](https://www.successed.net/), [Embrace G2](https://www.g2.com/products/embrace/reviews)). Replaceable in our case by the system being self-explanatory enough that the support call doesn't happen.

8. **Service-environment % auto-calculation — Embrace** ([SourceForge](https://sourceforge.net/software/product/EmbraceIEP/)). Derived-field discipline; the case manager should never type a number a computer can derive from service minutes.

---

## Sources

- Chalkbeat — [NYC panel approves $43M to replace SESIS (Oct 2021)](https://www.chalkbeat.org/newyork/2021/10/8/22716822/sesis-special-education-nyc-schools-experis/)
- Chalkbeat — [Report links SESIS struggles and DOE's contracting practices (Nov 2011)](https://ny.chalkbeat.org/2011/11/29/21109765/report-links-sesis-struggles-and-doe-s-contracting-practices)
- G2 — [PowerSchool Special Programs Reviews](https://www.g2.com/products/powerschool-special-programs/reviews)
- G2 — [Frontline Special Education Management Reviews](https://www.g2.com/products/frontline-special-education-management-software/reviews)
- G2 — [Embrace Reviews](https://www.g2.com/products/embrace/reviews)
- G2 — [SuccessEd Reviews](https://www.g2.com/products/successed/reviews)
- G2 — [IEPPLUS Reviews](https://www.g2.com/products/iepplus/reviews)
- G2 — [PowerSchool eSchoolPlus Reviews](https://www.g2.com/products/powerschool-powerschool-eschoolplus/reviews)
- G2 — [Frontline IEP Reviews (legacy)](https://www.g2crowd.com/products/frontline-iep/reviews)
- Fullmind Learning — [Frontline IEP Review: Features, Pros & Cons, Alternatives](https://www.fullmindlearning.com/blog/frontline-iep-review)
- Frontline Education — [Collaboration Portal FAQs](https://help.frontlinek12.com/Documents/SEIIEPDirect/Collaboration_Portal_FAQs.pdf)
- Frontline Education — [IEP Management product page](https://www.frontlineeducation.com/special-programs/special-ed-software/iep-management/)
- PowerSchool — [Special Programs product page](https://www.powerschool.com/products/student-information/special-programs/)
- PowerSchool — [Special Programs Parent Portal docs](https://sp-programs.powerschool-docs.com/special-programs-parent-portal/latest/)
- Alabama Achieves — [PSSP End Users Experience Part 1 (PDF)](https://www.alabamaachieves.org/wp-content/uploads/2021/07/Special-Programs-End-Users-Experience-Part-1-Agenda.pdf)
- Alabama Achieves — [PSSP End Users Experience Part 2 (PDF)](https://www.alabamaachieves.org/wp-content/uploads/2021/07/Special-Programs-End-Users-Experience-Part-2-Agenda.pdf)
- PCG — [Translation and IEPs (PDF)](https://www.edplan.com/documents/PCG_Translation%20and%20IEPs.pdf)
- PCG — [IEP Online for Special Education](https://pcgcanada.com/data-systems/iep-online-for-special-education/)
- EdSource — [Immigrant parents report faulty, slow translation of special education documents (2023)](https://edsource.org/2023/immigrant-parents-report-faulty-slow-translation-of-special-education-documents/700531)
- EmbraceEducation — [Product home](https://www.embraceeducation.com/) and [IEP software page](https://www.embraceeducation.com/iep-software/)
- SourceForge — [EmbraceIEP listing](https://sourceforge.net/software/product/EmbraceIEP/)
- SuccessEd — [Vendor home](https://www.successed.net/)
