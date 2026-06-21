# ADR-0008: FERPA-grade audit trail substrate + records-access workflow

**Status:** adopted

## Context

Two adjacent privacy obligations:

- **FERPA §99.32 (OBL-015)** — disclosure log: every disclosure of personally identifiable information to outside parties must be recorded with party + legitimate interest + (for emergencies) articulable threat; retained as long as the underlying record; parents/eligible students may inspect
- **IDEA §300.613 (OBL-047)** — parent records access: must produce records within 45 days OR before any meeting, whichever sooner
- **FERPA §99.31(a)(1) + §99.32(d) (OBL-056)** — disclosures to "school officials with legitimate educational interest" are exempt from recordation
- **FERPA §99.10 (OBL-055)** — FERPA parent inspection right (45 days; subsumed by IDEA for IDEA-eligible)

The existing iep-rights-graph app already implements an `audit_logs` table that commits a row in the same transaction as every write — this is the foundation. This ADR formalizes the architecture and adds the records-access workflow + pre-meeting trigger detection.

## Constraints (obligations)

- [OBL-015](../obligations.md) — FERPA disclosure log (verified, §99.32)
- [OBL-044](../obligations.md) — IEP accessibility to implementers (verified, §300.323(d))
- [OBL-047](../obligations.md) — Records access dual-constraint (verified, §300.613)
- [OBL-055](../obligations.md) — FERPA parent inspection (paraphrase)
- [OBL-056](../obligations.md) — Legitimate-interest carve-out (paraphrase)
- [AMB-016](../synthesis/ambiguity-resolution-log.md), [AMB-017](../synthesis/ambiguity-resolution-log.md), [AMB-018](../synthesis/ambiguity-resolution-log.md)

## Decision

### Audit log as the substrate

Every write transaction commits an `audit_logs` row containing:

```typescript
type AuditLog = {
  id: string
  tenantId: string
  studentId: string | null      // null for system-level events
  actorPersonId: string
  actorRole: PersonaKind
  actionKind: ActionKind         // e.g., 'iep.created', 'service_session.recorded', 'pwn.sent'
  actionData: jsonb              // before/after snapshots, payload
  recordedAt: timestamp          // event time
  committedAt: timestamp         // transaction commit time
  ipAddress: string | null
  userAgent: string | null
  // for §99.32 disclosure recordation:
  disclosureContext: jsonb | null  // populated when this action is an outside-disclosure
}
```

This is conservative-correct: it logs everything, including internal access by school officials. This exceeds FERPA's §99.32 requirement (which exempts school-officials-with-legitimate-interest). The conservative posture is good for due-process defense; the operational disclosure log is materialized from this raw audit via a view.

### Disclosure log materialization

A `disclosure_records` materialized view filters audit rows to those that are §99.32-reportable:

```sql
CREATE MATERIALIZED VIEW disclosure_records AS
SELECT
  audit_logs.id,
  audit_logs.student_id,
  audit_logs.recorded_at,
  audit_logs.action_data->>'party_identity' AS party,
  audit_logs.action_data->>'legitimate_interest' AS legitimate_interest,
  audit_logs.action_data->>'articulable_threat' AS articulable_threat,  -- emergency disclosure
  audit_logs.actor_person_id AS recording_official
FROM audit_logs
WHERE audit_logs.action_kind IN ('disclosure.outside_party', 'disclosure.emergency')
  AND NOT (audit_logs.action_data->>'school_official_with_legitimate_interest')::boolean
ORDER BY audit_logs.student_id, audit_logs.recorded_at;

CREATE UNIQUE INDEX ON disclosure_records (id);
```

Parents/eligible students can inspect the disclosure log for their student per §99.32(c). The architecture's parent portal renders this view filtered to the parent's student.

### Records-access workflow

The records-access request is itself an audit event triggering a workflow:

```text
records_request_received
├─ context: studentId, requestingPartyId, requestedRecords[], requestDate
├─ on(REQUEST_VALIDATED) → producing_response
├─ producing_response
│   ├─ deadline trigger 1: 45 calendar days from request (FERPA + IDEA floor)
│   ├─ deadline trigger 2: before any meeting (IDEA §300.613, OBL-047) — pre-meeting detection
│   │   └─ check for upcoming ARD, eligibility meeting, hearing in the calendar
│   ├─ deadline trigger 3: explanation/interpretation request — separate trigger
│   ├─ on(RECORDS_PRODUCED) → delivered
│   └─ on(EXPLANATION_PROVIDED) → delivered
├─ delivered
│   ├─ artifact: records package + cover note
│   └─ trigger: audit log entry for the delivery (closes the loop)
└─ acknowledgment
    └─ parent-confirmed receipt (optional but recommended)
```

**Pre-meeting trigger detection:** when an ARD is scheduled, the system queries `records_requests` for pending requests on this student. If any exists, the records production deadline is set to the ARD date minus 1 business day (operating margin). Per §300.613, the response must precede the meeting.

### Eligibility-type routing

- IDEA-eligible students: §300.613 controls (45 days + before any meeting)
- §504-only students: §99.10 controls (45 days)
- Child-find-in-progress students: §99.10 controls (no IEP yet, no IDEA records to access pre-meeting)

### Disclosure types

```typescript
type DisclosureType =
  | 'school_official_with_legitimate_interest'  // §99.32(d) exempt; LOGGED in audit but NOT in disclosure_records view
  | 'parent_or_eligible_student'                // §99.32(d) exempt
  | 'with_written_consent'                       // §99.32(d) exempt
  | 'directory_information'                      // §99.32(d) exempt
  | 'outside_audit_or_evaluation'                // §99.31(a)(3) — RECORDED in disclosure_records
  | 'outside_research'                           // §99.31(a)(6) — RECORDED
  | 'subpoena_or_court_order'                    // §99.31(a)(9) — RECORDED
  | 'health_safety_emergency'                    // §99.31(a)(10) — RECORDED with articulable_threat
  | 'transfer_to_another_school'                 // §99.31(a)(2) — RECORDED
  | 'state_or_local_authority'                   // §99.31(a)(5) — RECORDED
  | 'other_outside_party'                        // RECORDED
```

### Implementer notification (cross-cuts to §300.323(d))

Per §300.323(d) + OBL-044, the IEP must be accessible to each implementer with notice of specific responsibilities. The existing iep-rights-graph app's `MUST_BE_INFORMED_OF` graph edges + acknowledgment workflow implements this. The architectural decision: **this notification path is also the FERPA "legitimate educational interest" substantiation** for the implementer's record access. One mechanism, two compliance benefits.

## Alternatives considered

1. **Separate disclosure log table written manually on each disclosure** — rejected. Easy to miss; doesn't survive transaction failures.
2. **Materialized view over a single audit log (chosen)** — single source of truth; conservative-correct; disclosure log is derived.
3. **External SIEM** — orthogonal; the audit log substrate is the architectural floor; SIEM is an export.

## Consequences

**Enables:**

- FERPA §99.32 compliance via a materialized view; parent inspection right backed by data
- Records-access workflow with pre-meeting trigger; IDEA §300.613 dual-constraint met
- Implementer notification as both IDEA §300.323(d) and FERPA §99.31(a)(1) compliance
- Due-process defense: comprehensive audit log
- Subpoena response: structured disclosure recording

**Forecloses:**

- "Conservative-correct" log can grow large. Need retention policy for old rows (per §99.32(a)(2): "as long as the record is maintained").

**Migration cost if wrong:** low. Existing audit_logs table is already in place; materialized view is additive.

## Failure modes

- **Disclosure recorded without articulable_threat field when emergency exception used.** Mitigation: emergency-disclosure form requires this field at write-time.
- **Pre-meeting trigger missed because meeting was scheduled after request.** Mitigation: any meeting schedule event re-checks pending records requests; updates deadlines accordingly.
- **Multi-parent records access — one parent requests, other has rights revoked.** Mitigation: legal-party edges + persona derivation per ADR-0007 determine who can access; system validates.
- **External system disclosure (SIS sync) not logged.** Mitigation: every external integration commits an audit row; integration tests verify.

## References

- [sources/federal-regulations/34-cfr-99-and-28-cfr-35.md](../sources/federal-regulations/34-cfr-99-and-28-cfr-35.md) — §99.32 verbatim
- [synthesis/obligation-interaction-map.md](../synthesis/obligation-interaction-map.md) — Family 3 + Family 8 (records-access dual-constraint)
- existing app: [prototypes/iep-case-management/src/db/schema/audit.ts](../../../prototypes/iep-case-management/src/db/schema/audit.ts), [prototypes/iep-case-management/src/lib/audit.ts](../../../prototypes/iep-case-management/src/lib/audit.ts)
- spec section: [case-management.md](../../../temp/texas-funcational-product/case-management.md) — C12 (audit trail surface)
