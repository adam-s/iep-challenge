/**
 * OBL-020 — Amendment without an ARD meeting per 34 CFR §300.324(a)(4)
 * and 19 TAC §89.1050(j).
 *
 * The regulation lets the LEA and parent agree in writing to amend a
 * student's IEP between annual ARDs — but four classes of change are
 * explicitly off-limits:
 *
 *   • Eligibility determinations (§300.306)
 *   • Annual goals
 *   • LRE / placement changes
 *   • Anything requiring fresh parental consent
 *
 * This module classifies a proposed amendment into a closed enum of
 * AmendmentFieldKinds and runs four checks. A "green-zone" kind passes
 * the kind-vs-meeting gate; a "red-zone" kind never does. The wizard
 * surfaces the result via `<ChecksPanel items={result.checks} />` and
 * the API route re-runs the validator before persisting so a malicious
 * client can't slip a red-zone amendment past the form.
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
  eligibility: "evaluation" as never, // unreachable — red-zone is blocked before PWN handoff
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

export function validateAmendmentScope(p: AmendmentProposal): AmendmentScopeResult {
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
  // Red-zone kinds never reach the PWN handoff; this is defensive — if a
  // caller asks anyway, default the safer scope so the form doesn't crash.
  const scope = PWN_SCOPE[kind];
  return scope === "placement" ? "placement" : "fape_provision";
}

export function fieldKindLabel(kind: AmendmentFieldKind): string {
  return FIELD_LABEL[kind];
}

export function isGreenZone(kind: AmendmentFieldKind): boolean {
  return GREEN_ZONE.has(kind);
}
