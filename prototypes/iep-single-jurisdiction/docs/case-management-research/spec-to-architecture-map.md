# Spec → Architecture Map

Maps each capability in [temp/texas-funcational-product/case-management.md](../../temp/texas-funcational-product/case-management.md) (C1–C16) and [goal-building.md](../../temp/texas-funcational-product/goal-building.md) (R1–R14) to the obligations that constrain it and the ADRs that govern its architecture.

If a row says "no ADR yet," the architectural decision still rests on the obligations cited; a focused ADR may be written when the capability is built.

## Case-management capabilities (C1–C16)

| Spec | Capability | Obligations | ADRs | Notes |
| --- | --- | --- | --- | --- |
| C1 | Caseload dashboard | OBL-001, 002, 004, 005, 007, 009, 010, 015, 044, 047 | ADR-0002 (deadline calculator drives "what's on fire today"), ADR-0006 (eligibility-type discriminator), ADR-0008 (audit substrate) | Composed view over deadline state + persona-scoped visibility |
| C2 | Deadline + compliance calendar | OBL-001, 002, 003, 004, 005, 006, 007, 008, 009, 019, 047, 057, 058, 059 | ADR-0002 (the engine) | District calendar input mandatory |
| C3 | Goal-linked evidence capture | OBL-009, 011, 023, 068 (Endrew F.), 069 (Show Me library) | ADR-0001 (schema anchoring) | Mobile-first per Phase C inference |
| C4 | Service-minute logging | OBL-008, 022, 023, 044, 053 (Medicaid) | ADR-0001 (service-line 5-field shape), ADR-0008 (audit) | Medicaid context per OBL-053 |
| C5 | Accommodation-delivery log | OBL-008, 044, 045 (special factors) | ADR-0001 (accommodations are part of IEP content) | New surface beyond competitive baseline |
| C6 | Progress visualization (aimline + trendline) | OBL-009, 068 (Endrew F.), 070 (Indicator 13) | ADR-0001 | The Endrew F. defense surface; under-implemented in competitive landscape |
| C7 | Periodic progress reports | OBL-009, 068 | ADR-0001 + existing progress-report.ts xstate | Already partially implemented |
| C8 | PLAAFP autofill | OBL-011, 068 | ADR-0001 | Derives from C3/C4/C5/C6 captured data |
| C9 | ARD prep packet | OBL-002, 004, 010, 037, 045, 058 | ADR-0003 (ARD lifecycle), ADR-0001 (content model) | Composed view at ARD transition |
| C10 | PWN + consent tracking | OBL-014, 016, 021, 048 | ADR-0004 (PWN + consent) | Highest-leverage compliance gain |
| C11 | Team and parent communication log | OBL-015, 016, 021, 044 | ADR-0008 (audit substrate) | All comms are audit events |
| C12 | Audit trail surface | OBL-015, 047, 055, 056 | ADR-0008 | Disclosure log + records-access workflow |
| C13 | Texas ARD terminology in tenants | (no specific obligation; tenant-level render concern) | ADR-0003 (ARD machine is Texas-shaped by default) | Configurable per tenant |
| C14 | §504 students in same caseload | OBL-063, 064, 065, 066, 067 | ADR-0006 (eligibility-type) | Discriminator + parallel workflows |
| C15 | Role-scoped access | OBL-046 (surrogate parent), OBL-010, 044 | ADR-0007 (legal-party roles) | ReBAC-extended for surrogate + adult student |
| C16 | Offline-first capture | (no specific obligation; technical decision) | no ADR yet | Implementation decision; mobile capture in C3 |

## Goal-building capabilities (R1–R14)

| Spec | Capability | Obligations | ADRs | Notes |
| --- | --- | --- | --- | --- |
| R1 | Four-component editor (timeframe / conditions / behavior / criterion) | OBL-011, 069 | ADR-0001 (4-component structure in goal record) | Texas-specific via 19 TAC §89.1055 |
| R2 | Goal-type selection (academic / functional) | OBL-011, 012, 022 | ADR-0001 | Drives form layout |
| R3 | TEKS picker (academic goals) | OBL-011 | ADR-0001 | Texas-specific data |
| R4 | Measurement-method library (Show Me) | OBL-009, 069 | ADR-0001 | TEA-recommended per OBL-069 |
| R5 | Prompt-level expectation | OBL-011 | ADR-0001 | Required for behavior/communication/self-care |
| R6 | Baseline from PLAAFP | OBL-011 | ADR-0001 | PLAAFP-linkage in schema |
| R7 | Vague-language linter | OBL-011, 068 (Endrew F.) | ADR-0001 | Defense against Endrew F. "merely more than de minimis" |
| R8 | Short-term objectives / benchmarks | OBL-012 | ADR-0001 | Required for alternate-assessment students |
| R9 | Texas-curated goal-template library | OBL-011, 068, 069 | no ADR | Curation work, not architecture |
| R10 | Goal versioning + amendment trail | OBL-020 | ADR-0003 (ARD machine) | Goal revisions are IEP version revisions |
| R11 | Goal ownership | OBL-009, 044 | ADR-0007 (role architecture) | Owner is a persona |
| R12 | Postsecondary transition goals (age 14+) | OBL-013, 030, 031, 070 (Indicator 13) | ADR-0001, ADR-0003 (transition ARD subtype) | Texas age-14; federal age-16; Indicator 13 8 components |
| R13 | Progress-reporting cadence per goal | OBL-009 | ADR-0001 (cadence stored per goal) | Default to district report-card schedule |
| R14 | Evidence-cited authoring assist (LLM) | (no specific obligation; product decision) | no ADR yet | The citation-grounded chat surface from iep-resource-chat |

## Coverage check

**Spec capabilities with full ADR backing (architecturally decided):** C1, C2, C3, C4, C5, C6, C7, C8, C9, C10, C11, C12, C14, C15; R1, R2, R3, R4, R5, R6, R7, R8, R10, R11, R12, R13. That is 26 of 30 spec items.

**Spec capabilities without ADR yet (decisions deferred):** C13 (Texas terminology — tenant-level render concern), C16 (offline-first — technical implementation choice), R9 (template library curation), R14 (LLM authoring assist — product scope decision).

**Architectural elements added by research that the spec did not enumerate:**

- **Discipline state machine** (ADR-0005) — spec mentions BIP in C5 obliquely but doesn't enumerate manifestation determination, IAES, stay-put, pre-eligibility protections. Filled by ADR-0005.
- **Indicator 13 compliance** (OBL-070) — spec mentions transition (R12) but not the OSEP 8-component Indicator. ADR-0003 + ADR-0001 require all 8.
- **Restraint event reporting** (OBL-061) — spec does not mention. ADR-0005 incorporates.
- **§504 dual-with-IDEA distinction** (OBL-067, ADR-0006) — spec C14 treats §504 as a separate population; the dual case (IDEA student also covered by §504) is missed.
- **Pre-eligibility protections for suspected disability** (OBL-062) — spec does not mention; ADR-0005 covers.
- **WCAG 2.1 AA / 2.2 AA accessibility floor** (OBL-054) — spec does not enumerate; addressed by existing iep-rights-graph commitment.

## Obligations by ADR (reverse mapping)

| ADR | Obligations covered |
| --- | --- |
| ADR-0001 IEP content model | 011, 017 (challenged), 022, 023, 025, 026, 027, 029, 031, 045, 068, 070 |
| ADR-0002 Deadline calculator | 001, 002, 003, 004, 005, 007, 009, 019, 047, 057, 058, 059 |
| ADR-0003 ARD lifecycle | 002, 004, 007, 010, 013, 019, 020, 037, 038, 049, 058 |
| ADR-0004 PWN + consent | 014, 016, 021, 048 |
| ADR-0005 Discipline state machine | 028, 057, 058, 059, 060, 061, 062 |
| ADR-0006 Eligibility-type + §504 | 046, 062, 063, 064, 065, 066, 067 |
| ADR-0007 Legal-party roles | 018, 030, 046 (surrogate), 052 |
| ADR-0008 Audit + records access | 015, 044, 047, 055, 056 |

**Obligations not yet covered by an ADR:**

- OBL-006 (REED before reevaluation) — operative procedure; needs an ADR or covered by ADR-0003 ARD subtype "reevaluation_REED"
- OBL-008 (implementation as soon as possible) — covered in spirit by ADR-0008 audit but warrants its own architectural decision on "implementation tracking"
- OBL-012 (short-term objectives) — covered by ADR-0001 but only obliquely
- OBL-024 (interim revision triggers) — covered by ADR-0003 ARD machine triggers
- OBL-033 (service spec goal-scoped linkage) — covered by ADR-0001
- OBL-034 (assessment justification per-content-area) — covered by ADR-0001
- OBL-035 (signature ≠ agreement) — covered by ADR-0003
- OBL-036 (video surveillance) — out of v1 scope per decision
- OBL-039 (district transition designee) — covered by ADR-0007 (role architecture)
- OBL-040, 041, 042 (ESY, graduation/SOP, state complaint 60-day) — extracted only; need 19 TAC §89 verification first
- OBL-043 (parent IEP copy at no cost) — implicit in ADR-0001
- OBL-050, 051 (transfer-student record transmittal, comparable services) — needs an ADR or covered by ADR-0003 + ADR-0008
- OBL-052 (Part C → Part B transition) — needs an ADR or covered by ADR-0003 + ADR-0002
- OBL-053 (Medicaid annual consent) — covered by ADR-0004
- OBL-054 (WCAG 2.1 AA) — covered by existing iep-rights-graph commitment
- OBL-068 (Endrew F.) — covered by ADR-0001
- OBL-069 (Show Me library) — covered by ADR-0001
- OBL-070 (Indicator 13) — covered by ADR-0001 + ADR-0003

**Coverage rate:** 8 ADRs cover ~55 of 70 obligation tuples. The remaining ~15 are either (a) implicit in existing ADRs, (b) extracted-only awaiting 19 TAC verification, or (c) out-of-scope for v1.

## Net status

**Phase A primary-source research:** complete. The 19 TAC §89 access gap was resolved 2026-05-11 via the TEA-hosted PDF compilation; the operative text is now in the corpus. **~40 of 70 obligations `verified-against-primary`** with operative quotes (up from 28 — the 12-obligation lift is the §89 verification sweep). 1 obligation challenged (OBL-017 reframed). 11 ambiguities triaged with 6 newly resolved (AMB-005, 010, 012, 013, 014, 015). 8 contradictions catalogued.

**Phase B interpretation layer:** consolidated survey complete + per-case primary-text notes for the three load-bearing SCOTUS cases (Rowley, Honig, Endrew F.). Court precedent (Endrew F. as operative FAPE standard) integrated. SPP/APR Indicator 13 mechanically enforceable.

**Phase C practitioner + competitive:** consolidated survey complete. Architectural opportunities identified.

**Architecture decisions:** 8 ADRs cover the load-bearing surfaces. The spec's 30 capabilities map cleanly to the ADRs + obligations. Six prototype reconciliation fixes landed 2026-05-11 (FIIE absence-extension formula, OBL-007/019/005/025 citation corrections, ARD recess danger/expulsion carve-out guard, restraint two-event notification split).

**Remaining open items for v1 architecture freeze:**

1. ~~19 TAC §89 primary-source verification~~ — **CLOSED 2026-05-11** via TEA-hosted PDF (ch089aa.pdf, 70 pages, April 2026 Update).
2. Texas SPED attorney review of ADRs (per plan; logistics-dependent) — **deferred permanently** (out-of-scope for software).
3. ~~ESC18 Legal Framework spot-check~~ — **closed by §89 retrieval** (Legal Framework was a secondary mirror of the rule text we now have directly).
4. Resource-health audit of legacy URLs — deferred (low value once primary text is in the corpus).
5. Out-of-scope decisions for v1: video surveillance (OBL-036), full Medicaid claim generation (OBL-053 scope question), parent portal scope, LLM authoring assist scope — **deferred permanently** (scope decisions, not research gaps).
6. Remaining unverified obligations (~30 of 70): some are TEA-guidance-only practice items (OBL-067 §504 annual review, OBL-069 Show Me) that are not federally mandated; others (e.g., OBL-040–042 candidate new tuples) need their own tuple instantiation. None are blocking the prototype.

The architecture is **ready to implement** for the surfaces ADRs 0001–0008 cover. The prototype already encodes the verified primary text and the post-2026-05-11 reconciliation fixes. Future research passes should target: (a) Cedar Rapids/Schaffer/Forest Grove/Fry/Perez SCOTUS per-case notes if they become load-bearing for new surfaces (currently they don't); (b) instantiation of OBL-040, OBL-041, OBL-042 candidates surfaced in the §89 verification.

## Obligation → UI surface map (added 2026-05-11)

Each verified-against-primary obligation has a single owning persona (where reasonable) and at least one UI surface that represents the work the obligation creates. Status reflects what the running prototype renders today, not what the schema can store.

Status values:

- **adequate** — surface exists, represents the obligation correctly, persona can act on it.
- **incomplete** — surface exists but misses required elements (e.g. a deadline column without a status band, a queue without an overflow affordance, a list without filter).
- **missing** — no surface today.
- **deletable** — a surface exists but carries no obligation work — delete or merge into a surface that does.

| OBL | Title | Persona owner | Surface today | Status |
| --- | --- | --- | --- | --- |
| OBL-001 | Initial FIE 45 school days | evaluator (clock owner) + CM | `/evaluations` kanban + `/students/[id]` evaluation panel | incomplete (countdown uses calendar days, not school days — Phase 2.4) |
| OBL-002 | Post-FIE ARD 30 calendar days | case manager | `/` action queue (no dedicated trigger today) | incomplete |
| OBL-003 | Summer rollover for post-FIE ARD | case manager | none | missing |
| OBL-004 | Annual ARD ≤ 365 days | case manager | `/` action queue + caseload health "annual reviews overdue" | adequate |
| OBL-005 | Triennial reevaluation (3 years) | evaluator + CM | none | missing |
| OBL-006 | REED before reevaluation | evaluator | `/evaluations` sibling panel | incomplete (rebuild as inline drawer checklist — Phase 2.4) |
| OBL-007 | 5-school-day ARD written notice | case manager | none — invitation/notice tracking absent | missing |
| OBL-008 | Implement agreed changes ASAP | case manager | none | missing |
| OBL-009 | Progress reporting ≥ report-card cadence | SPED teacher + RSP | partial progress-report drafter exists | incomplete (auto-prefill from measurements missing) |
| OBL-010 | ARD committee composition | case manager | none — composition not validated in UI | missing |
| OBL-011 | Measurable annual goals (4 components) | case manager | `/ieps/[id]` | incomplete (no 4-component validator surface) |
| OBL-012 | Short-term objectives (alt-assessment) | case manager | `/ieps/[id]` | incomplete |
| OBL-013 | Transition goals age 14+ | case manager | `/ieps/[id]` | incomplete |
| OBL-014 | PWN for proposed/refused changes | case manager (draft) + admin (sign) | `/pwn/new` wizard + `/admin` signature queue | adequate (wizard scaffolded; mutation wiring is Phase 2.1) |
| OBL-015 | FERPA disclosure audit trail | administrator | none on UI; backend captures | missing UI |
| OBL-016 | LEP parent language access | case manager + family | none (Spanish toggle deferred) | missing |
| OBL-017 | Texas Model IEP Form floor | — (challenged: permissive, not the floor) | — | — |
| OBL-018 | Transfer-of-rights notice ≤ 1y before 18 | case manager + family | none | missing |
| OBL-019 | 10-school-day ARD recess on disagreement | case manager + administrator | state machine wired; no UI | missing UI |
| OBL-020 | Amendment without meeting | case manager | none | missing |
| OBL-021 | Spanish-required IEP copy | case manager + family | deferred per user direction | deferred |
| OBL-022 | Placement not based on category / convenience | case manager | implicit in `/ieps/[id]` services panel | incomplete |
| OBL-023 | F/D/L + start/end per service line | case manager (author) + RSP + gen-ed (implementer) | `/ieps/[id]` services + `/today` row | incomplete |
| OBL-024 | Interim revision triggers | SPED teacher (flag) + CM (act) | none — sped branch missing (Phase 2.3) | missing |
| OBL-025 | Autism 11-strategy consideration | case manager | none | missing |
| OBL-026 | VI braille presumption + ECC | case manager | none | missing |
| OBL-027 | Harmful-effects analysis | case manager | none | missing |
| OBL-028 | BIP as part of IEP | case manager | `/ieps/[id]` | incomplete |
| OBL-029 | Alt-assessment justification (3 fields) | case manager + evaluator | `/ieps/[id]` | incomplete |
| OBL-030 | State transition consideration age 14 | case manager | `/ieps/[id]` | incomplete |
| OBL-031 | Federal postsecondary goals age 16 | case manager | `/ieps/[id]` | incomplete |
| OBL-032 | Supplemental Accelerated Instruction post-STAAR | case manager + admin | none | missing |
| OBL-033 | Service spec is goal-scoped | case manager | `/ieps/[id]` | incomplete |
| OBL-034 | Section IX per-content-area justification | case manager | `/ieps/[id]` | incomplete |
| OBL-035 | Signature = attendance, not agreement | case manager + family | none | missing |
| OBL-036 | Video surveillance request right | administrator | out of scope v1 | deferred |
| OBL-037 | Per-member signature with agree/disagree | case manager | none | missing |
| OBL-038 | Majority vote prohibited in ARD | case manager | implicit | incomplete |
| OBL-039 | District transition designee | administrator | none | missing |
| OBL-043 | Parent receives IEP copy at no cost | case manager + family | none UI; backend captures | missing UI |
| OBL-044 | Implementer-specific responsibilities notice | case manager → gen-ed + RSP | none | missing |
| OBL-045 | Special-factors consideration | case manager | none | missing |
| OBL-046 | Surrogate parent appointment | administrator | none | missing |
| OBL-047 | Records access 45 days + before meeting | family + administrator | partial `/family/records` (planned Phase 2.2) | missing |
| OBL-048 | Consent revocation handling | family | `/family/consent/[id]` (planned Phase 2.1) | missing |
| OBL-049 | Team excusal procedure | case manager + gen-ed/RSP | none | missing |
| OBL-050 | Record transmittal on transfer | case manager | none | missing |
| OBL-051 | Comparable services on transfer | case manager | none | missing |
| OBL-052 | Part C → Part B (3rd birthday IEP) | evaluator + CM | none | missing |
| OBL-053 | Medicaid annual consent | case manager + family | out of scope v1 | deferred |
| OBL-054 | WCAG 2.1 AA accessibility | platform-wide | axe in CI; surface-wide | adequate |
| OBL-055 | FERPA parent inspection | family | folded into OBL-047 | adequate |
| OBL-056 | Legitimate educational interest carve-out | administrator | none | missing |
| OBL-057 | 10-school-day removal threshold | administrator + CM | `/admin` discipline aggregate | incomplete |
| OBL-058 | Manifestation determination 10-school-day | CM + administrator | `/admin` signature queue + state machine | incomplete (drill-down missing) |
| OBL-059 | 45-school-day IAES (special circumstances) | administrator + CM | state machine wired; no UI | missing UI |
| OBL-060 | Stay-put during discipline appeals | administrator | state machine wired; no UI | missing UI |
| OBL-061 | Restraint documentation + parent notice | CM + administrator | state machine wired; no UI | missing UI |
| OBL-062 | Pre-eligibility protections | administrator + CM | none | missing |
| OBL-063 | §504 child find + preplacement eval | evaluator + administrator | none | missing |
| OBL-064 | §504 placement decision by group | administrator | none | missing |
| OBL-065 | §504 periodic reevaluation | evaluator | none | missing |
| OBL-066 | §504 procedural safeguards | administrator + family | none | missing |
| OBL-067 | §504 annual plan review (district practice) | CM + administrator | none | missing |
| OBL-068 | Endrew F. progress standard | case manager (author lens) | implicit; not surfaced | missing UI |
| OBL-069 | Measurement methods (TEA Show Me) | SPED teacher + RSP | implicit | missing UI |
| OBL-070 | Indicator 13 — 8-component transition IEP | administrator | `/admin` indicator card | adequate (Phase 2.5 drill-down planned) |

## Surface-level verdicts

What stays, what's deletable, what's missing entirely:

- **`/` (caseload home)** — adequate for case_manager; **incomplete** for special_ed_teacher (Phase 2.3 sped branch). H-01 salutation bug + H-02 mobile overlap are Phase 1.
- **`/today`** — adequate for gen-ed + RSP after the table-paradigm rebuild. TimeRibbon collision bugs in Phase 1.
- **`/family`** — adequate as the home; child surfaces (`/family/consent/[id]`, `/family/notices/[id]`, `/family/records`) all **missing** today, planned Phase 2.1 + 2.2.
- **`/admin`** — adequate as district health; indicator drill-down missing (Phase 2.5); discipline cluster oversight surfaces missing.
- **`/evaluations`** — incomplete (calendar-day clock bug, REED panel separated from cards). Phase 2.4 closes both.
- **`/pwn/new`** — adequate wizard scaffold; mutation wiring is Phase 2.1.
- **`/compliance`** — incomplete; gets header + tabbed rebuild in Phase 1.5 + 2.5.
- **`/students`** — kept, persona-aware filter + DataTable + DetailDrawer rebuild in Phase 1.4. Serves the admin scanning role + CM cross-caseload reference.
- **`/ieps`** — **deletable**. The case manager reaches IEPs from `/`, `/students/[id]`, or `/compliance`. The admin reaches them via `/compliance` or audit drill-down. No persona's journey requires an "all IEPs" index. Delete the surface; redirect to `/students` or `/compliance` depending on the referrer.
- **`/people`** — **deletable** as a stand-alone surface. Fold "staff & roles" into `/admin` as a tab when surrogate-appointment ([OBL-046]) and district transition designee ([OBL-039]) get their UI surfaces. Until then, redirect to `/admin`.
- **`/design`** — preview surface; not a user surface; stays.

## Coverage gaps to flag

After Phase 1 + 2 lands, the prototype represents the following obligation clusters:

- **Family decision flow** (consent + notice acknowledgment + records request) — `verified-against-primary` for OBL-007 / OBL-014 / OBL-015 / OBL-047 / OBL-048; UI lands in Phase 2.1 + 2.2.
- **FIIE clock + REED** — OBL-001 / OBL-006; UI lands in Phase 2.4.
- **Goal-data freshness** — OBL-009 / OBL-024; UI lands in Phase 2.3.
- **District indicator drill-down** — OBL-001 / OBL-057-062 / OBL-070; UI lands in Phase 2.5.

After Phase 2, **these clusters remain `missing` UI**:

- **ARD lifecycle wizard** (OBL-002, 007, 010, 037, 049) — state machine wired; no surface.
- **Discipline cluster UI** (OBL-019, 057, 058, 059, 060, 061, 062) — state machine wired; admin queue partial; no drill-down.
- **§504 lifecycle** (OBL-063-067) — schema present; no UI flow.
- **Special factors + autism / VI supplements** (OBL-025, 026, 027, 045) — checklist surfaces missing in `/ieps/[id]`.
- **Transition lifecycle** (OBL-013, 030, 031, 039, 070) — IEP authoring surface incomplete; admin indicator adequate.
- **Transfer-in / Part-C transition** (OBL-050, 051, 052) — none.
- **Surrogate appointment** (OBL-046) — none.
- **Transfer of rights** (OBL-018) — none.

These are the **post-Phase-2 backlog** — gated by surface priority + practitioner workflow weight, not by research.
