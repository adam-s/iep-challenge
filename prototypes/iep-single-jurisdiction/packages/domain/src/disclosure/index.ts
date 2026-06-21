/**
 * FERPA §99.32 disclosure classification.
 *
 * Every state-changing action writes an `audit_logs` row. Most rows
 * are school officials acting on a legitimate educational interest —
 * §99.32(d) exempts those from the parent disclosure log. A narrow
 * subset are recordable disclosures the parent has a right to inspect
 * under §99.32(c) (third-party requests, transfer-of-records to
 * another district, subpoena responses).
 *
 * Trust model — one direction only:
 *   - `RECORDABLE_DISCLOSURE_ACTIONS` is the ONLY way a row enters the
 *     parent-facing log. Adding a verb here is a deliberate code change
 *     that ships with a migration / lift / red-team pass.
 *   - `metadata.disclosureType ∈ EXEMPT_DISCLOSURE_TYPES` may *further
 *     narrow* a recordable row (a `records_request.responded` to the
 *     parent themselves shouldn't double-up on the parent log). It
 *     cannot promote a non-recordable action to recordable.
 *
 * The earlier shape — "any non-exempt disclosureType is recordable" —
 * was an escape hatch the wrong direction: an exempt label on a
 * recordable row hides the disclosure; allowing metadata to *invert*
 * the action allowlist meant a renamed key could silently exempt a
 * legitimate third-party disclosure. The single-direction rule keeps
 * the parent-log scope a function of the action verb, not a string
 * any future caller can scribble.
 *
 * Lifted from prototypes/iep-case-management/src/lib/disclosure/
 * recordable-actions.ts; same vocabulary, dropped the tenant-aware
 * trim the monorepo doesn't need, tightened the inversion path.
 */

// FERPA §99.32(c) requires the LEA to record every disclosure that's
// not exempt under §99.32(d). The exemption list is narrow (school
// officials with LEI; the parent themselves; written-consent
// disclosures; directory information) — everything else lands in the
// parent-inspection log. The verb list below is the canonical
// vocabulary: a row whose `action` matches one of these enters the
// recordable log; a row whose `action` doesn't is treated as internal
// audit and stays out of the family-facing surface.
//
// Adding a verb here is a deliberate decision: it commits the codebase
// to surfacing that action on /parent/disclosures. Removing one
// removes a parent right, so removals require a red-team pass.
export const RECORDABLE_DISCLOSURE_ACTIONS: ReadonlySet<string> = new Set([
  // Records-request lifecycle (§99.10 + §99.32(c)).
  "records_request.responded",
  "records_request.submitted_to_external_agency",
  "records_request.denied",
  // Inter-district transfer of the IEP / cumulative folder (§300.323(g),
  // §99.31(a)(2) — disclosure to the receiving district is recordable
  // unless the parent has given written consent to forward).
  "transfer.records_sent_to_receiving_district",
  // Health & medical (Medicaid, school health, third-party providers).
  "medical_record_released",
  // Law-enforcement / subpoena responses (§99.31(a)(9) judicial order
  // or lawfully-issued subpoena disclosures must be logged).
  "law_enforcement_request_responded",
  "subpoena_responded",
  // Generic third-party disclosure — the catch-all for releases that
  // don't fit a more specific verb. Use sparingly; prefer adding a
  // typed verb above so the surface can render a meaningful label.
  "third_party_disclosure",
]);

export const EXEMPT_DISCLOSURE_TYPES: ReadonlySet<string> = new Set([
  "school_official_with_legitimate_interest",
  "parent_or_eligible_student",
  "with_written_consent",
  "directory_information",
]);

export interface ClassifyArgs {
  action: string;
  metadata?: Record<string, unknown> | null;
}

export function isRecordableDisclosure(args: ClassifyArgs): boolean {
  if (!RECORDABLE_DISCLOSURE_ACTIONS.has(args.action)) return false;
  const dt = readDisclosureType(args.metadata);
  if (dt && EXEMPT_DISCLOSURE_TYPES.has(dt)) return false;
  return true;
}

export function readDisclosureType(
  metadata: Record<string, unknown> | null | undefined,
): string | null {
  if (!metadata) return null;
  const v = metadata.disclosureType;
  return typeof v === "string" ? v : null;
}

// Plain-language label used on the family + admin surfaces. Verb form,
// audience neutral — the page voices it appropriately.
export function prettyDisclosureAction(action: string): string {
  switch (action) {
    case "records_request.responded":
      return "Records request fulfilled";
    case "records_request.created":
      return "Records request received";
    case "records_request.submitted_to_external_agency":
      return "Records sent to another agency";
    case "records_request.denied":
      return "Records request denied";
    case "transfer.records_sent_to_receiving_district":
      return "Records sent to receiving district";
    case "medical_record_released":
      return "Health record released";
    case "law_enforcement_request_responded":
      return "Law-enforcement request answered";
    case "subpoena_responded":
      return "Subpoena response sent";
    case "third_party_disclosure":
      return "Disclosure to a third party";
    default:
      return action.replace(/_/g, " ").replace(/\./g, " — ");
  }
}
