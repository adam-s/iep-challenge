// OBL-022 — prohibition on basing services on category, availability,
// convenience, or configuration. Per TEA *Technical Assistance: IEP
// Development* (July 2020) p. 17, service and program decisions must be
// based on the individual student's abilities and needs and NOT on the
// five enumerated prohibited bases below. Federal anchor: 34 CFR §300.116
// (placement) + §300.324 (development).

export interface ProhibitedBasis {
  key: string;
  label: string;
  helper: string;
}

export const PROHIBITED_SERVICE_BASES = [
  {
    key: "disability_category",
    label: "Category of disability",
    helper:
      "Services were not selected because of the student's special-education category label (e.g., autism, OHI).",
  },
  {
    key: "program_personnel_availability",
    label: "Availability of programs or personnel",
    helper:
      "Services were not narrowed because the district currently lacks a given program or staff role.",
  },
  {
    key: "space_availability",
    label: "Current availability of space",
    helper:
      "Services were not reduced because a particular room, setting, or building does not currently have capacity.",
  },
  {
    key: "administrative_convenience",
    label: "Administrative convenience",
    helper:
      "Services were not shaped to fit scheduling, transportation, or paperwork ease.",
  },
  {
    key: "configuration_of_delivery",
    label: "How the LEA configured its delivery system",
    helper:
      "Services were not constrained by the district's current pull-out / push-in / continuum configuration.",
  },
] as const satisfies ReadonlyArray<ProhibitedBasis>;

export type ProhibitedBasisKey =
  (typeof PROHIBITED_SERVICE_BASES)[number]["key"];

export const PROHIBITED_BASIS_KEYS = PROHIBITED_SERVICE_BASES.map(
  (b) => b.key,
) as ProhibitedBasisKey[];

// Shape persisted under `ieps.metadata.serviceBasisAttestation`. The
// attestation has two halves: a positive individualization rationale
// (what about the student drove the service decisions) and a per-basis
// negative attestation (none of the five prohibited bases were drivers).
export interface ServiceBasisAttestationState {
  /** Free-text individualization rationale — what the team relied on. */
  individualizationRationale?: string;
  /** Per-basis acknowledgement. `true` means the team affirms this basis
   * did NOT drive the decision. Absent = not yet acknowledged. */
  prohibitedBasisAcknowledged: Partial<Record<ProhibitedBasisKey, boolean>>;
  updatedAt?: string;
  updatedBy?: string;
}

export function isAttestationComplete(
  state: ServiceBasisAttestationState | null | undefined,
): boolean {
  if (!state) return false;
  if (!state.individualizationRationale?.trim()) return false;
  for (const k of PROHIBITED_BASIS_KEYS) {
    if (state.prohibitedBasisAcknowledged?.[k] !== true) return false;
  }
  return true;
}

export function countBasisAcknowledged(
  state: ServiceBasisAttestationState | null | undefined,
): number {
  if (!state) return 0;
  let n = 0;
  for (const k of PROHIBITED_BASIS_KEYS) {
    if (state.prohibitedBasisAcknowledged?.[k] === true) n += 1;
  }
  return n;
}
