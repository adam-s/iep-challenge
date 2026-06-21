/**
 * Amendment-without-meeting scope validator. OBL-020 / 34 CFR §300.324(a)(4)
 * / 19 TAC §89.1050(j).
 *
 * The regulation lets the LEA and parent agree in writing to amend an
 * existing IEP between annual ARDs, but four classes of change are
 * explicitly off-limits:
 *
 *   • Eligibility determinations (§300.306)
 *   • Annual goals
 *   • LRE / placement changes
 *   • Anything requiring fresh parental consent
 *
 * This module classifies every proposed change against a closed enum of
 * AmendmentFieldKinds. A "green-zone" kind passes the gate; "red-zone"
 * kinds never do. Two consumers:
 *
 *   - validateAmendmentScope(proposal)  → wizard / UI; surfaces detailed
 *     reasons, requires a ≥20-char description
 *   - amendmentScopeAllowed(fields[])   → ARD lifecycle machine guard; quick
 *     yes/no on the underlying scope diff
 *
 * Ported from prototypes/iep-case-management/src/lib/ard/amendment-scope.ts with
 * the additional `amendmentScopeAllowed()` helper for machine integration.
 */

export const AMENDMENT_FIELD_KINDS = [
  // GREEN ZONE — amendable without a meeting (§300.324(a)(4) opt-in path)
  "service_location",
  "service_schedule",
  "support_setting",
  "support_description",
  "present_levels",
  "accommodation_add",
  // RED ZONE — meeting required (§300.324(a)(4)(ii))
  "goal_text",
  "eligibility",
  "placement_change",
  "consent_requiring",
] as const;

export type AmendmentFieldKind = (typeof AMENDMENT_FIELD_KINDS)[number];

const GREEN_ZONE: ReadonlySet<AmendmentFieldKind> = new Set([
  "service_location",
  "service_schedule",
  "support_setting",
  "support_description",
  "present_levels",
  "accommodation_add",
]);

const RED_ZONE_REASON: Record<AmendmentFieldKind, string | null> = {
  service_location: null,
  service_schedule: null,
  support_setting: null,
  support_description: null,
  present_levels: null,
  accommodation_add: null,
  goal_text: "Annual goals can only be changed at an ARD meeting (§300.324(a)(4)(ii)).",
  eligibility: "Eligibility determinations require an ARD (§300.306).",
  placement_change: "Placement / LRE changes require an ARD (§300.116).",
  consent_requiring: "Changes that require fresh parental consent must go through an ARD.",
};

const FIELD_LABEL: Record<AmendmentFieldKind, string> = {
  service_location: "Service location",
  service_schedule: "Service schedule (within current minutes envelope)",
  support_setting: "Support setting",
  support_description: "Support wording refinement",
  present_levels: "Present-levels narrative",
  accommodation_add: "Accommodation (additive only)",
  goal_text: "Annual goal text",
  eligibility: "Eligibility determination",
  placement_change: "Placement / LRE",
  consent_requiring: "Consent-requiring change",
};

const PWN_SCOPE: Record<AmendmentFieldKind, "placement" | "fape_provision"> = {
  service_location: "placement",
  service_schedule: "fape_provision",
  support_setting: "fape_provision",
  support_description: "fape_provision",
  present_levels: "fape_provision",
  accommodation_add: "fape_provision",
  goal_text: "fape_provision",
  eligibility: "fape_provision",
  placement_change: "placement",
  consent_requiring: "fape_provision",
};

export interface AmendmentProposal {
  iepVersionId: string;
  fieldKind: AmendmentFieldKind;
  description: string;
}

export interface AmendmentCheck {
  label: string;
  ok: boolean;
  reason?: string;
}

export interface AmendmentScopeResult {
  ok: boolean;
  checks: AmendmentCheck[];
  blocked: Array<{ field: string; reason: string }>;
}

const DESCRIPTION_MIN = 20;

/**
 * Wizard / UI validator. Returns a structured result the form can render.
 */
export function validateAmendmentScope(
  p: AmendmentProposal,
): AmendmentScopeResult {
  const description = (p.description ?? "").trim();
  const isGreen = GREEN_ZONE.has(p.fieldKind);
  const redZoneReason = RED_ZONE_REASON[p.fieldKind];

  const checks: AmendmentCheck[] = [
    {
      label: "Field is amendable without a meeting",
      ok: isGreen,
      reason: isGreen ? undefined : (redZoneReason ?? "Red-zone field"),
    },
    {
      label: `Change description has enough detail (≥${DESCRIPTION_MIN} chars)`,
      ok: description.length >= DESCRIPTION_MIN,
      reason:
        description.length >= DESCRIPTION_MIN
          ? undefined
          : `Currently ${description.length} chars — describe what's changing and why.`,
    },
    {
      label: "No fresh parental consent required",
      ok: isGreen,
      reason: isGreen
        ? undefined
        : "Red-zone fields trigger a new consent under §300.300.",
    },
    {
      label: "PWN will be drafted under §300.503",
      ok: true,
    },
  ];

  const blocked: Array<{ field: string; reason: string }> = [];
  if (!isGreen && redZoneReason) {
    blocked.push({ field: FIELD_LABEL[p.fieldKind], reason: redZoneReason });
  }
  if (description.length < DESCRIPTION_MIN) {
    blocked.push({
      field: "Description",
      reason: `Describe the change in ${DESCRIPTION_MIN}+ characters.`,
    });
  }

  return {
    ok: checks.every((c) => c.ok),
    checks,
    blocked,
  };
}

/**
 * Machine-guard shape: each AmendmentField carries an explicit kind, plus
 * the field name and old/new values. amendmentScopeAllowed returns ok=true
 * iff every field's kind is green-zone.
 */
export interface AmendmentField {
  kind: AmendmentFieldKind;
  field: string;
  from: unknown;
  to: unknown;
}

export function amendmentScopeAllowed(
  fields: AmendmentField[],
):
  | { ok: true }
  | { ok: false; reason: string; offending: AmendmentField[] } {
  if (fields.length === 0) {
    return {
      ok: false,
      reason:
        "amendment scope is empty — provide at least one field change in scopeDiff.fields",
      offending: [],
    };
  }
  const offending = fields.filter((f) => !GREEN_ZONE.has(f.kind));
  if (offending.length === 0) return { ok: true };
  const first = offending[0];
  const reason =
    RED_ZONE_REASON[first.kind] ??
    `${FIELD_LABEL[first.kind]} is not amendable without a meeting`;
  return { ok: false, reason, offending };
}

export function pwnScopeFor(
  kind: AmendmentFieldKind,
): "placement" | "fape_provision" {
  const scope = PWN_SCOPE[kind];
  return scope === "placement" ? "placement" : "fape_provision";
}

export function fieldKindLabel(kind: AmendmentFieldKind): string {
  return FIELD_LABEL[kind];
}

export function isGreenZone(kind: AmendmentFieldKind): boolean {
  return GREEN_ZONE.has(kind);
}
