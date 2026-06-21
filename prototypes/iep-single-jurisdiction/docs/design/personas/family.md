# Family — Texas SPED journey

## Who

Ms. Reyes (or Mr. Reyes; or the surrogate appointed under [OBL-046]; or an adult student who has assumed rights under [OBL-018]). She is the **IDEA parent of record** for Ana, age 11. She holds educational decision-making rights, consents on Ana's behalf for evaluation and placement, receives every Prior Written Notice the district produces about Ana, and has the right to inspect Ana's records within 45 days of a request — and **before any IEP meeting** ([OBL-047]). She has a job, a phone, and approximately three minutes between Ana's after-school program and dinner.

## Weekly journey

The family journey is **episodic**, not daily. Surfaces appear when an obligation creates a touchpoint:

1. **Notice arrives ([OBL-007], [OBL-014])** — ARD invitation arrived five school days before the meeting; or a Prior Written Notice describing a proposed/refused change. She gets the notice in plain language, with a "what does this mean for Ana?" expansion. She acknowledges receipt; the system captures the audit trail.
2. **Consent decision ([OBL-001], [OBL-005], [OBL-048])** — the school wants to evaluate Ana; or wants to reevaluate; or she wants to revoke a prior consent. She lands on `/family/consent/[id]` — side-by-side "If I agree" / "If I refuse" framing + "I want to talk to my case manager first." Sign or refuse. **Refusal is as easy as consent** — the UI does not nudge.
3. **Annual ARD invitation** — five-school-day invitation lands ([OBL-007]). She RSVPs. If she needs translation per [OBL-016], it's already routed.
4. **Records request ([OBL-015], [OBL-047])** — she submits a request for Ana's records via `/family/records`. The 45-day clock starts. If the request precedes an ARD, [OBL-047] requires fulfillment **before** the meeting.
5. **Age-of-majority approaches ([OBL-018])** — one year before Ana's 18th birthday, the rights-transfer notice arrives. Ana becomes the rights-holder unless guardianship continues.
6. **§504 plan** — if Ana is on a §504 plan instead of an IEP, the same touchpoints apply with §504 vocabulary ([OBL-063-066]).
7. **At any moment · `/family`** — the home surface. Child-first. Pending decisions surface in a calm action queue. If nothing is pending, the surface says so explicitly with a green check, and the TrustSignal at the bottom confirms her records are intact.

## Obligations this role traverses

Surface-status key: ✅ shipped end-to-end · ⚠ partial · ❌ missing · 〰 deferred per [navigation.md § Deferred to post-MVP](../navigation.md#deferred-to-post-mvp).

| OBL | Title | Trigger | What the family does | Surface today |
|-----|-------|---------|----------------------|---------------|
| [OBL-001] | Initial FIE 45 school days | school requests evaluation | grants or refuses written consent | ✅ `/family` queue → `/family/consent/[id]` |
| [OBL-005] | Triennial reevaluation (waivable in writing) | 3-year window | consents to reevaluation or waives in writing | ✅ `/family/consent/[id]` |
| [OBL-007] | 5-school-day ARD notice | ARD scheduled | receives + acknowledges | ✅ `/family` ARD card + `/family/notices/[id]` |
| [OBL-014] | PWN for proposed/refused changes | school action or refusal | reviews + acknowledges | ✅ `/family/notices/[id]` + `PATCH /api/pwn/[id]` ack |
| [OBL-015] | FERPA disclosure audit trail | external request for records | sees disclosure history in her records view | ❌ audit substrate captures; no parent-facing log report |
| [OBL-016] | LEP parent language access | family primary language ≠ English | reads notices in language; gets translator for ARD | 〰 routing flag fires; translated copy production post-MVP |
| [OBL-018] | Transfer-of-rights notice ≤1 year before age 18 | student turns 17 | receives notice + understands rights flow | ❌ no age-17 trigger or notice surface |
| [OBL-021] | Parent copy of IEP (Spanish required) | new IEP finalized | receives copy in language | ⚠ `/family/iep/[id]` renders the plan (browser-printable in English); Spanish version 〰 |
| [OBL-035] | Signature = attendance, not agreement | ARD held | signs attendance; agree/disagree recorded separately | ❌ no family-side signature surface |
| [OBL-038] | Majority vote prohibited in ARD | ARD held | her disagreement does not get voted away | implicit; ARD machine + minutes record per-decision agreement |
| [OBL-043] | Parent receives IEP copy at no cost | IEP finalized | receives copy | ✅ `/family/iep/[id]` printable surface |
| [OBL-047] | Records access — 45 days + before any meeting | parent requests | submits request; receives by deadline | ⚠ `/api/records-requests` API exists; family-side request form not built |
| [OBL-048] | Consent revocation handling | parent revokes | submits revocation; subsequent services prospectively cease | ✅ Cluster 13: family persona with IS_LEGAL_PARTY_FOR edge revokes from /family/consent/[id]; existing route auto-drafts the cessation-of-services PWN for the CM |
| [OBL-046] | Surrogate parent appointment | no known parent | surrogate operates as the parent in this product | implicit; admin-side appointment workflow missing |

## Required surfaces

1. ✅ **`/family`** — child-first home; pending decisions queue + ARD-upcoming card per child; trust signal (primary, mobile-first)
2. ✅ **`/family/consent/[id]`** — decision aid with "If you say YES" / "If you say NO" framing + sign/refuse
3. ✅ **`/family/notices/[id]`** — three-layer DisclosureCard (plain → context → verbatim §300.503(b)) + acknowledge
4. ✅ **`/family/progress`** — per-child progress trends powered by progress-report entries; links to full IEP
5. ✅ **`/family/iep/[id]`** — browser-printable plan (goals + supports + services); the OBL-043 parent copy
6. ⚠ **`/family/messages`** — thread list + read-only thread detail; **inline reply still missing**
7. ❌ **`/family/records`** — records request form + status of prior requests
8. ❌ **`/family/disclosures`** — FERPA §99.32(c) parent-inspection report

## Out of scope

- Compliance vocabulary (FIE, REED, IAES, MDR, ARD recess) — translated to plain English everywhere
- Federal citations — they belong behind progressive disclosure, never as default chrome
- Schema enums (eligibility types, predicate vocabulary) — translated via audience-aware vocabulary
- District metrics
- Other students' information

## Non-negotiables

- Every consent screen offers "I want to talk to Ms. Alvarez first" before "Refuse." The UI does not nudge toward one decision over the other.
- "Child Find in progress" renders as "Evaluation in progress" on family surfaces ([OBL-001] obligation, plain-language presentation).
- Translation is automatic when the preferred language is set; the English is the toggle, not the lead.
- TrustSignal is never red. If something is wrong, the system notifies the case manager + administrator, not the family.
- Refusing consent is as easy as granting it.
- The system represents the law accurately without making her read the law.

## Post-MVP state — for the next dev

**What shipped (May 2026 persona pass):** the family loop is the most complete of any persona's. María Hernández (Maya's mother) can see her pending decisions and unack'd notices on `/family`, drill into a consent decision with side-by-side outcomes, acknowledge a PWN, read her child's quarterly progress per goal on `/family/progress`, and print the full IEP from `/family/iep/[id]`. Upcoming ARDs surface as a calm in-line card on `/family`.

**Remaining gaps, in family-stress-impact order:**

1. **`/family/records` request form (OBL-047)** — currently the API exists but no surface. Without it, the parent can't exercise their 45-day records-access right from within the product.
2. **`/family/disclosures` FERPA §99.32(c) report (OBL-015 + OBL-055)** — parent right to inspect all disclosures of their child's record is unsupported.
3. **Inline message reply on `/family/messages/[threadId]`** — current thread view is read-only.
4. ~~Consent revocation verb (OBL-048)~~ — shipped in Cluster 13. /family/consent/[id] surfaces a two-tap "Revoke this consent" verb for received consents; the existing /api/consent revoke action auto-drafts the cessation-of-services PWN.
5. **Transfer-of-rights notice at age 17 (OBL-018)** — age-triggered notice; once issued, the persona switcher surfaces the now-adult student. Cross-cuts the case-manager persona.
6. **Spanish-mandatory IEP copy (OBL-021)** — deferred to the post-MVP translation pipeline.

[OBL-001]: ../../case-management-research/obligations.md#obl-001
[OBL-005]: ../../case-management-research/obligations.md#obl-005
[OBL-007]: ../../case-management-research/obligations.md#obl-007
[OBL-014]: ../../case-management-research/obligations.md#obl-014
[OBL-015]: ../../case-management-research/obligations.md#obl-015
[OBL-016]: ../../case-management-research/obligations.md#obl-016
[OBL-018]: ../../case-management-research/obligations.md#obl-018
[OBL-021]: ../../case-management-research/obligations.md#obl-021
[OBL-035]: ../../case-management-research/obligations.md#obl-035
[OBL-038]: ../../case-management-research/obligations.md#obl-038
[OBL-043]: ../../case-management-research/obligations.md#obl-043
[OBL-046]: ../../case-management-research/obligations.md#obl-046
[OBL-047]: ../../case-management-research/obligations.md#obl-047
[OBL-048]: ../../case-management-research/obligations.md#obl-048
