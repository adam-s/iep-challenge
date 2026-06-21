/**
 * FERPA §99.32 disclosure classification.
 *
 * Every state-changing route in this codebase writes an audit_logs row. Most
 * of them are school officials acting on a legitimate educational interest
 * — FERPA §99.32(d) exempts those from the parent disclosure log. A small
 * subset are recordable disclosures the parent has a right to inspect under
 * §99.32(c) (third-party requests, transfer-of-records to another district,
 * subpoena responses, etc.).
 *
 * Rather than tag every audit caller, we classify on read: a small allowlist
 * of action verbs counts as recordable by default, and any row may opt in or
 * out by setting `metadata.disclosureType` to one of the `disclosureTypeEnum`
 * values.
 */

/**
 * Action verbs that produce a recordable disclosure under §99.32 unless a
 * row's metadata says otherwise. Conservative by intent — most internal
 * writes (drafting, measuring, finalizing) are school-official-with-LEI
 * reads and don't belong on the parent log.
 */
export const RECORDABLE_DISCLOSURE_ACTIONS: ReadonlySet<string> = new Set([
  "records_request.responded",
]);

/**
 * §99.32(d) exempt disclosure types. A row carrying one of these in
 * metadata.disclosureType is exempt from the parent log even if the action
 * is on the recordable list (e.g. records_request.responded where the
 * requester is the parent themselves).
 */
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
  const dt = readDisclosureType(args.metadata);
  if (dt && EXEMPT_DISCLOSURE_TYPES.has(dt)) return false;
  if (dt) return true; // any non-exempt §99.32(a) type is recordable
  return RECORDABLE_DISCLOSURE_ACTIONS.has(args.action);
}

export function readDisclosureType(
  metadata: Record<string, unknown> | null | undefined,
): string | null {
  if (!metadata) return null;
  const v = metadata.disclosureType;
  return typeof v === "string" ? v : null;
}

/**
 * Plain-language label for the family/admin surfaces. Verb form, audience
 * neutral; the page wraps it in the right voice.
 */
export function prettyDisclosureAction(action: string): string {
  switch (action) {
    case "records_request.responded":
      return "Records request fulfilled";
    case "records_request.created":
      return "Records request received";
    default:
      return action.replace(/_/g, " ").replace(/\./g, " — ");
  }
}
