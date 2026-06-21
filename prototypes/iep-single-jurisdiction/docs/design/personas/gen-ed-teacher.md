# General-education teacher — Texas SPED journey

## Who

Mr. Patel. 5th-grade math, three sections, 78 students total. Four of those students have IEPs or §504 plans. He is not a special educator; he was handed a 12-page document for each of those students with an expectation that he'll implement the accommodations. He has 50 minutes between bells, a phone, a Chromebook, and no time to read federal regulations. He is the **in-class implementer** of the service spec authored by the case manager.

## Weekly journey

1. **Each period · `/today`** — opens to the current period. The system surfaces only the students with active IEP / 504 accommodations and only the supports that match today's lesson demands (the matcher already runs in `getTodayBrief`). For Period 3 — fractions intro — he sees three rows. Each row → one-tap **delivered / modified / not-needed**.
2. **At lesson transitions** — bulk "Mark all delivered" on the row when a period went as planned.
3. **Periodic · `/students/[id]`** — for context on what a student needs across subjects (not just his); occasional reference, not daily.
4. **When something doesn't fit** — log "modified" with a one-line note. This is the data that informs interim revision flagging by the SPED teacher under [OBL-024].

He **does not** read the full IEP day-to-day. The system extracts the implementer-facing slice (accommodations + supports + special factors that apply in his classroom) from [OBL-044] and presents it inline. He is notified of his specific implementation responsibilities under [OBL-044]; he does not have to go find them.

## Obligations this role traverses

Surface-status key: ✅ shipped end-to-end · ⚠ partial · ❌ missing.

| OBL | Title | Trigger | What the gen-ed teacher does | Surface today |
|-----|-------|---------|------------------------------|---------------|
| [OBL-023] | F/D/L + start/end per service line | service plan active for one of his students | log delivery state per scheduled lesson | ✅ `/today` row-per-(student × support) with one-tap "Mark delivered" → `/api/support-deliveries`; persona-gated landing redirect from `/` |
| [OBL-044] | Implementer-specific responsibilities | new IEP / 504 plan takes effect | receive the implementer slice + supports relevant to his class | ✅ Cluster 9: `/today` shows a "N new IEP assignments effective [date]" CareGapCard once the CM marks implementation underway; click lands on `/ieps/[id]` with the slice |
| [OBL-045] | Special-factors consideration | implementing IEP with special factors (behavior, LEP, braille, AT) | apply the factor-specific support during his lessons | ⚠ `/students/[id]` and ARD detail render factors; classroom-side application surface is the per-support context on `/today` |
| [OBL-010] | ARD committee composition (gen-ed teacher participation) | his student's ARD is held | attends — required member if student participates in gen ed | ❌ no teacher-side invitation surface; he doesn't see the ARD on his own home |
| [OBL-049] | Team excusal — written consent + input | required member can't attend ARD | submits written input in lieu of attending | ❌ no surface |
| [OBL-067] | Section 504 annual plan review | his 504 student's plan is up for review | provides input on classroom-observed effectiveness | ❌ no surface |

## Required surfaces

1. ✅ **`/today`** — `TrackBoardRow` per (student × support) grouped by period; one-tap "Mark delivered" lands on `/api/support-deliveries` (primary, daily, mobile-first). `(staff)/page.tsx` redirects gen-ed personas to `/today` on landing.
2. ✅ **`/students/[id]`** — implementer slice + supports across subjects (occasional)
3. ❌ **ARD invitation acknowledgment** — when one of his IEP students has an ARD scheduled, he gets the invitation; he can RSVP / submit written input under [OBL-049] if he can't attend

## Out of scope

- IEP authoring, PWN drafting, ARD scheduling — CM territory
- Goal-data measurement — that's the SPED teacher's domain
- Progress notes
- Records access, consent flows
- Any compliance counter, district metric, or audit signal
- Federal regulation citations — never displayed in his view

## Non-negotiables

- The lesson view fits one phone screen per period.
- "Mark all delivered" is one tap; "Log a modification" is one tap.
- He never sees a deadline timer; that's the case manager's job.
- He never sees an OBL ID, a federal citation, or schema vocabulary. The system tells him what to do, not why the law requires it.
- If he doesn't log, the system does not nag him. It surfaces the gap to the SPED teacher and case manager.

## Post-MVP state — for the next dev

**What shipped (May 2026 persona pass):** Mr. Patel now lands on a dedicated between-bells `/today` surface (gen-ed and RSP personas are redirected from `/` by `(staff)/page.tsx`). Each period shows the students with IEPs and the matched supports for the lesson; one-tap "Mark delivered" rounds the lesson into the audit trail.

**Remaining gaps:**

1. **ARD invitation + RSVP for gen-ed teachers (OBL-010 + OBL-049)** — gen-ed teacher is a required §300.321 ARD member when the student participates in general ed, but today he has no surface telling him an ARD is scheduled. He learns through email or hallway. This is also a case-manager surface gap.
2. ~~Implementer-specific responsibility notification (OBL-044)~~ — shipped in Cluster 9. When the CM finalizes an IEP and marks implementation underway, Mr. Patel sees an "N new IEP assignments effective [date]" CareGapCard on `/today` with student + count + a link into the version page.
3. **§504 annual review classroom input (OBL-067)** — gen-ed teachers contribute classroom-observed effectiveness; no form.

[OBL-010]: ../../case-management-research/obligations.md#obl-010
[OBL-023]: ../../case-management-research/obligations.md#obl-023
[OBL-024]: ../../case-management-research/obligations.md#obl-024
[OBL-044]: ../../case-management-research/obligations.md#obl-044
[OBL-045]: ../../case-management-research/obligations.md#obl-045
[OBL-049]: ../../case-management-research/obligations.md#obl-049
[OBL-067]: ../../case-management-research/obligations.md#obl-067
