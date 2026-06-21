# Named seed scenarios — Cedar Falls ISD

Catalog of the 25 named-scenario students baked into [`prototypes/iep-case-management/src/db/seed/`](../../prototypes/iep-case-management/src/db/seed/). Each one carries a specific story that exercises a particular IEP issue. The remaining ~95 students in the seed are happy-path filler so these stand out.

Use this catalog when:
- Writing demo scripts ("show me what overdue ARDs look like — switch to Mr. Brooks and look at Maya")
- Building UI features ("does my new tab actually surface Tyler Brooks's overdue MDR?")
- Red-team review ("walk through Sofía Reyes's flow and look for translation gaps")

UUIDs change on every `npm run db:seed` — look up live IDs in [`src/db/seed-snapshot.json`](../../prototypes/iep-case-management/src/db/seed-snapshot.json) (the `namedScenarios` array) when scripting.

## Index by failure mode

### Deadline / clock failures

| Student | Grade · School | `scenario` | What lights up | Persona to demo with |
|---|---|---|---|---|
| **Maya Hernández** | 8 · Northbrook MS | `annual_ard_overdue_long` | `/compliance` overdue tab (4 months past 365-day window); top of `/` queue with red rail | Mr. Brooks (case_manager) |
| **Hailey Brennan** | 2 · Maple Grove ES | `annual_ard_overdue_recent` | Softer overdue case — 15 days past; scheduled but not held | Ms. Alvarez |
| **Aiden Trần** | 3 · Maple Grove ES | `fiie_clock_red` | `/evaluations` overdue countdown (school day 47 of 45); `hearingRisk: true` flag in metadata | Dr. Kim (evaluator) |
| **Camille Foster** | 3 · Pinecrest ES | `fiie_clock_amber` | School day 44 of 45 — amber band | Ms. Holloway |
| **Marcus Adebayo** | 6 · Westfield MS | `fiie_clock_warning` | School day 38 of 45 — warning band | Mr. Nguyen |
| **Lila Anderson** | 4 · Pinecrest ES | `fiie_clock_info` | School day 32 of 45 — info band | Ms. Holloway |
| **Jamir Booker** | 5 · Maple Grove ES | `triennial_due_soon` | Reevaluation consent requested; report due in ~60 days | Ms. Alvarez |
| **Devontae Carter** | 10 · Cedar Falls HS | `pwn_drafted_undelivered` | 4 PWN drafts stuck 5–9 days; `/admin` signature queue has 4 rows for him | Dr. Washington |
| **Aisha Patel** | 8 · Northbrook MS | `consent_no_response` | Consent requested 35 days ago, no response — `consent.status = "requested"` | Mr. Brooks |

### Family-side friction (the empathy lens)

| Student | Grade · School | `scenario` | What lights up | Persona to demo with |
|---|---|---|---|---|
| **Sofía Reyes Mendoza** | 4 · Pinecrest ES | `spanish_mandatory_no_translation` | PWN delivered in English to Spanish-mandatory family; `translatedAt: null`. `/admin/signature/[id]` shows translation-required warning. | Dr. Washington (to see admin warning); switch to Sofía's mother (family) to see what she sees |
| **Jamal Whitfield** | 9 · Cedar Falls HS | `foster_split_consent` | Bio mom (still legal party) + foster mom both present in `IS_LEGAL_PARTY_FOR` edges; metadata notes conflict | Ms. Carter (case_manager) |
| **DeShawn Williams** | 3 · Maple Grove ES | `consent_refused_cessation` | Parent refused initial-services consent; cessation-of-services PWN was sent and acknowledged | Ms. Alvarez |
| **Aaliyah Thompson** | 12 · Cedar Falls HS | `aged_in_adult_student` | Turned 18 last month; `IS_LEGAL_PARTY_FOR` self-edge active, bio mom's edge has `legalPartyEndedAt` set. Consents now route to her, not mom. | Switch persona to Aaliyah herself |
| **Eli Park** | 7 · Northbrook MS | `surrogate_pending` | Bio parents not locatable; surrogate advocate (Ms. Jensen, on retainer) appointed 3 days ago, criteria-checklist pending | Mr. Brooks |
| **Brianna Walsh** | 6 · Westfield MS | `divorced_parents_both_legal` | Both bio parents on `IS_LEGAL_PARTY_FOR` edges, different surnames; metadata: "Both parents retain rights; copy both on PWNs." | Mr. Nguyen |
| **Riley Martinez** | 5 · Maple Grove ES | `failed_ard_scheduling` | 3 attempted ARD meetings — none held. Family has no email on file (paper channel preferred). | Ms. Alvarez |

### Implementation drift (teacher reality)

| Student | Grade · School | `scenario` | What lights up | Persona to demo with |
|---|---|---|---|---|
| **Liam Carter** | 7 · Northbrook MS | `high_support_count` | 10 supports across 5 different teachers (gen-ed Khan + Simmons, SPED Robinson, RSP Chen + OT Cho + BCBA Freeman). Coordination stress case. | Mr. Brooks |
| **Kayla Robinson** | 3 · Maple Grove ES | `services_under_delivered` | ~33% of planned sessions actually delivered. `/compliance` fulfillment tab finds her. | Ms. Alvarez |
| **Noah Pham** | 4 · Pinecrest ES | `stale_goal_data` | 4 goals with no measurements in > 30 days. Vietnamese-speaking family. SPED teacher home should show his rows red. | Mr. Diaz (special_ed_teacher) — switch and look at `/` |
| **Zoey Khouri** | 7 · Northbrook MS | `implementer_no_acknowledge` | Mr. Khan (her gen-ed teacher) has not acknowledged any of her IEP notices. Notices show `status: "delivered"` not `"acknowledged"`. | Mr. Brooks → open `/ieps/[id]/notify` |

### Discipline

| Student | Grade · School | `scenario` | What lights up | Persona to demo with |
|---|---|---|---|---|
| **Marcus Johnson** | 10 · Cedar Falls HS | `removal_approaching` | 4 short removals totaling 8 cumulative school days — warning band approaching 10-day threshold | Ms. Singleton |
| **Tyler Brooks** | 9 · Cedar Falls HS | `removal_threshold_breach` | 5 removals = 12 cumulative days. MDR overdue by 3 calendar days (`manifestation_determinations.outcome: "pending"`). | Ms. Carter |
| **Devon Reed** | 11 · Bridgewater Alt HS | `iaes_drug_offense` | IAES placement for drug possession (`special_circumstance: "drugs"`, 45 school days). Stay-put appeal filed 8 days ago; hearing decision pending. | Mr. Morales |
| **Jordan Hayes** | 7 · Westfield MS | `restraint_notice_overdue` | Restraint incident 2 days ago; verbal parent notification on day-of; TEA-format written documentation overdue (`teaFormatDocumented: false`). | Mr. Nguyen |
| **Antonio "Tony" Vasquez** | 12 · Bridgewater Alt HS | `mdr_no_manifestation_expelled` | Historical: MDR found `no_manifestation`; student expelled. Audit trail intact. | Mr. Morales |

## Index by demo route

What to switch to and where to go for each surface:

| Route | Persona | Named student to look for | Why |
|---|---|---|---|
| `/` | Mr. Brooks (Northbrook case manager) | Maya, Liam, Aisha | His Northbrook caseload includes 3 active scenarios |
| `/` (sped branch) | Mr. Diaz | Noah Pham | Stale goal data — the queue should show his goals red |
| `/today` | Mr. Khan | Zoey + Liam | Both are in his ELA 7 sections; his unacknowledged-notice pattern shows up |
| `/students` | Ms. Carter | Jamal Whitfield, Tyler Brooks | Both her caseload; foster-split + MDR-overdue cases visible in drawer |
| `/students/[id]` | Mr. Diaz | Noah Pham + `?goal=:goalId` | Scroll-and-highlight on the SPED teacher's daily workflow |
| `/ieps/[id]` | Mr. Brooks | Liam Carter | 10 supports across 5 teachers — see the coordination tab |
| `/evaluations` | Dr. Kim | Aiden Trần | Day-47 red countdown is hero on his eval card |
| `/compliance` | Dr. Washington or Ms. Alvarez | Maya (overdue tab), Zoey (notices tab), Kayla (services tab) | One named student lights up each tab |
| `/admin` | Dr. Washington | Devontae Carter (4 sign rows) | The signature queue is "real" |
| `/pwn/[id]` | Dr. Washington | Any of Devontae's drafts | Sign-and-send works; return-with-note works (replaces the old `/admin/signature/[id]`). |
| `/pwn/[id]` | Dr. Washington | Sofía Reyes's drafted PWN (if any) | Translation-required warning appears. |
| `/ards/[id]/prep` | Mr. Brooks | Maya Hernández's post-FIE ARD | §300.321 role-coverage check + excuse-with-input. |
| `/ards/[id]/minutes` | Mr. Brooks | Maya Hernández's ARD | `SignatureCeremony` — each required role self-signs with agreement posture. |
| `/discipline` + `/discipline/[id]` | Ms. Carter / Ms. Singleton | Tyler Brooks, Marcus Johnson, Devon Reed, Jordan Hayes | Cumulative-day rollup, IAES countdown + stay-put, MDR sign, restraint TEA-format ack. |
| `/evaluations/[id]/reed` | Dr. Kim | Jamir Booker (triennial due soon) | REED per-area decisions + attendees + parent-informed timestamp. |
| `/students/[id]/transition` | Mr. Brooks | Liam Carter / any age-14+ student | 10-issue Texas checklist + 4-domain goals at 16. |
| `/family` | Sofía Reyes's mother | her own household | Spanish-mandatory routing should appear; case-manager `mailto:` works |
| `/family/consent/[id]` | DeShawn Williams's mother | her account | Already-decided state — bounce home with receipt |

## Demographic distribution (for redesign sanity checks)

Cedar Falls ISD's 120 students follow approximate Texas-suburban SPED enrollment:

- **Ethnic surname distribution** — ~52% Hispanic, ~12% Black, ~30% white, ~6% Asian, balanced across schools
- **Eligibility mix** — SLD 35%, SI 20%, OHI 11%, Autism 12%, ED 6%, §504 ~10%, child-find in progress ~7%, others 9%
- **Language** — ~79% English, ~18% Spanish, ~3% Vietnamese (LEP families)
- **Grade distribution** — slight middle-school tilt (the data shape Texas districts actually have)

Family shapes baked in:
- ~2/3 students have 2 guardians; ~1/3 have 1
- 1 foster placement (Jamal)
- 1 surrogate appointment (Eli)
- 1 divorced household with both parents legal (Brianna)
- 1 aged-in adult student (Aaliyah)
- 1 paper-only household (Riley)
- ~22 Spanish-speaking households

## Counts on a fresh seed

For sanity-checking smoke tests:

| Table | Rows |
|---|---|
| `tenants` | 1 |
| `org_units` | 7 (1 district + 6 schools) |
| `persons` | 230 (40 staff + 190 family) |
| `students` | 120 (25 named + 95 filler) |
| `sections` | 16 |
| `section_enrollments` | ~252 |
| `ieps` / `iep_versions` | 95 |
| `goals` | 260 |
| `support_obligations` | 252 |
| `service_plans` | 161 |
| `evaluations` | 8 |
| `prior_written_notices` | 102 |
| `consent_records` | 104 |
| `meetings` | 99 |
| `implementation_notices` | 338 |
| `service_sessions` | ~2,286 |
| `goal_measurements` | ~2,065 |
| `evidence_items` (support deliveries) | ~2,500 |
| `discipline_incidents` | 12 |
| `manifestation_determinations` | 2 |
| `iaes_placements` | 1 |
| `restraint_incidents` | 1 |
| `section_504_plans` | 12 |
| `records_requests` | 4 |
| `graph_edges` | ~2,314 |

If these numbers shift by more than 10% on a re-seed without a templates or scenarios change, the seed has drifted — find the change before relying on the data.
