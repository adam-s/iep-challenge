# ADR-0002: Texas school-day deadline calculator with district-calendar input + absence-extension

**Status:** adopted

## Context

The case-management spec C2 specifies a deadline calendar covering 8 timelines. The Phase A.1 + A.2 research surfaced that these timelines use mixed units (school days, calendar days, years) keyed to district-specific instructional calendars, with at least one timeline requiring per-student attendance data (FIIE 45-school-day absence extension at TEC §29.004(a)(1)).

A naive single-unit deadline calculator gets compliance wrong. The architecture must implement a per-obligation typed-unit timeline engine with district-calendar input.

## Constraints (obligations)

- [OBL-001](../obligations.md) — FIIE 45 school days + absence extension (verified, TEC §29.004(a))
- [OBL-002](../obligations.md) — Post-FIE ARD 30 calendar days (**verified-against-primary**, 34 CFR §300.323(c) + 19 TAC §89.1011(g) with two summer carve-outs)
- [OBL-003](../obligations.md) — Summer rollover trigger window (verified, TEC §29.004(a-1))
- [OBL-004](../obligations.md) — Annual ARD 365 days (verified, 34 CFR §300.324(b)(1))
- [OBL-005](../obligations.md) — Triennial reevaluation 3 years (**verified-against-primary**, 34 CFR §300.303 — no Texas-specific anchor; original §89.1085 citation was incorrect — that section governs TSBVI/TSD placement)
- [OBL-007](../obligations.md) — 5-school-day ARD notice (**verified-against-primary**, 19 TAC §89.1050(d) and §89.1075(h) — original §89.1045 citation was incorrect, that section does not exist)
- [OBL-009](../obligations.md) — Progress reporting cadence per IEP (verified, 34 CFR §300.320(a)(3)(ii))
- [OBL-019](../obligations.md) — 10-school-day ARD recess (**verified-against-primary**, 19 TAC §89.1055(p)(1) — NOT §89.1050 as originally cited; includes danger/expellable-offense carve-out)
- [OBL-047](../obligations.md) — Records access 45 days OR before any meeting (verified, 34 CFR §300.613)
- [OBL-057](../obligations.md) — 10-school-day cumulative removal threshold (verified, 34 CFR §300.530(b)–(c))
- [OBL-058](../obligations.md) — Manifestation determination within 10 school days of placement change (verified, 34 CFR §300.530(e))
- [OBL-059](../obligations.md) — 45-school-day IAES (verified, 34 CFR §300.530(g))
- [AMB-009](../synthesis/ambiguity-resolution-log.md), [AMB-012](../synthesis/ambiguity-resolution-log.md), [AMB-013](../synthesis/ambiguity-resolution-log.md)

## Decision

Implement the deadline calculator as a **per-obligation typed-unit timeline engine** with three core inputs:

1. **Anchor date** — the event triggering the timeline (consent received, FIE complete, ARD held, removal day 1, etc.)
2. **District instructional calendar** — per-tenant, per-school-year data structure listing instructional vs non-instructional days; defines "school day" per TEC §29.004(a-2) (excludes summer break) and per district-defined holidays
3. **Per-student adjustments** — attendance data (for FIIE absence extension), prior records (for cumulative removal counter), recess state (for ARD recess countdown)

Each obligation has a tuple in code mirroring the obligation catalog tuple:

```typescript
type ObligationTimeline = {
  oblId: string                          // e.g., "OBL-001"
  trigger: TriggerEventType               // discriminated union
  actor: ActorRole                        // who must act
  unit: 'school_days' | 'calendar_days' | 'years' | 'mixed'
  window: number | 'reasonable' | 'before_any_meeting'
  citation: string                        // operative statute/regulation
  unitResolver: (anchor: Date, ctx: DistrictCalendarContext) => Date
  adjustments?: (anchor: Date, ctx: StudentContext) => DateAdjustments
  alertWindows: number[]                  // e.g., [60, 30, 14, 7] days before
}
```

The unit resolver uses the district calendar:

- `school_days(n, calendar)` → returns the date that is `n` instructional days after anchor, skipping non-instructional days per the calendar and per TEC §29.004(a-2) summer exclusion
- `calendar_days(n)` → straightforward n-day arithmetic
- `years(n)` → year-arithmetic with leap-year handling
- `mixed` → e.g., OBL-003 (summer rollover): "June 30 of consent year + 15 school days into next school year"

The adjustments function handles per-student state:

- FIIE absence extension: `if student has >3 absence days in the FIIE window, extend deadline by (absence_count - 3) school days`
- Cumulative removal counter: walk discipline events; threshold at 10 cumulative school days
- ARD recess: pause active deadlines for 10 school days when recess invoked

District calendar is a `district_instructional_calendars` table, per tenant per school year:

```sql
CREATE TABLE district_instructional_calendars (
    tenant_id UUID,
    school_year VARCHAR(9),  -- '2025-2026'
    last_instructional_day DATE,    -- spring term
    first_instructional_day DATE,   -- next fall term
    non_instructional_dates DATE[], -- holidays + breaks during the year
    PRIMARY KEY (tenant_id, school_year)
);
```

The calculator function signature:

```typescript
function nextDeadline(
  obligation: ObligationTimeline,
  anchor: Date,
  ctx: {
    districtCalendar: DistrictCalendarContext
    studentContext?: StudentContext  // for adjustments
  }
): {
  deadline: Date
  daysUntil: number
  alertLevel: 'safe' | 'approaching' | 'imminent' | 'overdue'
  unitUsed: string
  unitsRemaining: number
  citation: string
}
```

## Alternatives considered

1. **Single-unit calculator (calendar days only) with policy-level "school day = 1.4x calendar day" approximation** — rejected. Approximation fails on Texas tenants for FIIE (real school-day count differs by district based on actual instructional days).
2. **District calendar as global constant per state** — rejected. Districts within Texas have different calendars (holidays vary, intersession days vary, summer school may count).
3. **Per-obligation typed-unit engine with district calendar input (chosen)** — accurate, extensible to multi-state, supports per-student adjustments. Higher upfront work; lower compliance risk.

## Consequences

**Enables:**

- Accurate Texas-school-day arithmetic per district
- Per-student timeline adjustment (absence extension, cumulative removal, recess pause)
- Multi-state by extending obligation tuples + calendar table; no calculator rewrite
- Forensic-replay: replay all timeline events; verify no deadline was silently missed

**Forecloses:**

- "Use the cron/scheduler default day counting" approach. Cannot.
- Hardcoded deadline values per obligation. All must come from the obligation tuple + calendar context.

**Migration cost if wrong:** low. Obligation tuples are data; the calculator is a single module.

## Failure modes

- **District calendar not loaded for tenant.** Mitigation: calculator throws on missing calendar; tenant onboarding requires calendar ingestion.
- **Calendar updates mid-year.** Mitigation: calendar is immutable per school year; mid-year changes require new school-year record.
- **Attendance data lag.** Mitigation: FIIE absence extension recalculates daily; latest attendance state always controls.
- **Multi-day events (e.g., ARD spans two days).** Mitigation: deadlines key to the day the event is finalized (anchor date = ARD signed date).

## References

- [synthesis/a1-texas-iep-spine.md](../synthesis/a1-texas-iep-spine.md) — timeline mechanics + the operative algebra table
- [synthesis/obligation-interaction-map.md](../synthesis/obligation-interaction-map.md) — Constraint 6 (district calendar is shared data)
- [sources/texas-statute/tec-ch29.md](../sources/texas-statute/tec-ch29.md) — TEC §29.004 verbatim
- spec section: [case-management.md](../../../temp/texas-funcational-product/case-management.md) — C2 deadline calendar
- existing app: [prototypes/iep-case-management/src/db/queries/](../../../prototypes/iep-case-management/src/db/queries/)
