// OBL-020 — amendment without an ARD meeting per 34 CFR §300.324(a)(4)
// and 19 TAC §89.1050(j). Lifted from
// prototypes/iep-case-management/src/lib/ard/amendment-scope.ts.
//
// Four classes of change are explicitly off-limits to no-meeting
// amendments: eligibility, annual goals, placement/LRE, and anything
// that triggers fresh parental consent. This module classifies a
// proposed amendment into a closed enum and runs four checks. The
// wizard surfaces the result; the server action re-runs the validator
// so a hand-crafted payload can't slip a red-zone amendment past the
// form.

export const AMENDMENT_FIELD_KINDS = [
  "service_location",
  "service_schedule",
  "support_setting",
  "support_description",
  "present_levels",
  "accommodation_add",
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
  goal_text:
    "Annual goals can only be changed at an ARD meeting (§300.324(a)(4)(ii)).",
  eligibility: "Eligibility determinations require an ARD (§300.306).",
  placement_change: "Placement / LRE changes require an ARD (§300.116).",
  consent_requiring:
    "Changes that require fresh parental consent must go through an ARD.",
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
  // Red-zone kinds never reach the PWN handoff; the entry is unreachable.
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

export function validateAmendmentScope(
  p: AmendmentProposal,
): AmendmentScopeResult {
  const description = (p.description ?? "").trim();
  const isGreenZone = GREEN_ZONE.has(p.fieldKind);
  const redZoneReason = RED_ZONE_REASON[p.fieldKind];

  const checks: AmendmentCheck[] = [
    {
      label: "Field is amendable without a meeting",
      ok: isGreenZone,
      reason: isGreenZone ? undefined : (redZoneReason ?? "Red-zone field"),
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
      ok: isGreenZone,
      reason: isGreenZone
        ? undefined
        : "Red-zone fields trigger a new consent under §300.300.",
    },
    {
      label: "PWN will be drafted under §300.503",
      ok: true,
    },
  ];

  const blocked: Array<{ field: string; reason: string }> = [];
  if (!isGreenZone && redZoneReason) {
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

export function pwnScopeFor(
  kind: AmendmentFieldKind,
): "placement" | "fape_provision" {
  return PWN_SCOPE[kind];
}

export function fieldKindLabel(kind: AmendmentFieldKind): string {
  return FIELD_LABEL[kind];
}

export function isGreenZone(kind: AmendmentFieldKind): boolean {
  return GREEN_ZONE.has(kind);
}
