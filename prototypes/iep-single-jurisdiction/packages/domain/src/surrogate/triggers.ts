// 34 CFR §300.519 — surrogate parent appointment. The LEA must appoint a
// surrogate within a reasonable time after determining that no parent is
// available. The taxonomy of "no parent available" is closed.

export const SURROGATE_TRIGGERS = [
  "no_parent_identifiable",
  "parent_not_locatable",
  "ward_of_state",
  "unaccompanied_homeless_youth",
] as const;
export type SurrogateTrigger = (typeof SURROGATE_TRIGGERS)[number];

export const SURROGATE_TRIGGER_LABEL: Record<SurrogateTrigger, string> = {
  no_parent_identifiable: "No parent can be identified",
  parent_not_locatable: "Parent cannot be located",
  ward_of_state: "Ward of the State",
  unaccompanied_homeless_youth:
    "Unaccompanied homeless youth (McKinney-Vento)",
};

export const SURROGATE_TRIGGER_DESCRIPTION: Record<SurrogateTrigger, string> = {
  no_parent_identifiable:
    "LEA cannot identify any biological, adoptive, or surrogate parent for this child.",
  parent_not_locatable:
    "Despite reasonable efforts, the LEA has been unable to discover the whereabouts of a parent.",
  ward_of_state:
    "The student is in the custody of the State (CPS / DFPS).",
  unaccompanied_homeless_youth:
    "Unaccompanied youth lacking fixed, regular, and adequate nighttime residence.",
};

// `metadata.partyType` taxonomy on the legal-party graph edge. The
// rights graph already trusts the edge for family-persona reads; the
// partyType distinguishes how the party came to hold those rights.
export const LEGAL_PARTY_TYPES = [
  "biological_parent",
  "adoptive_parent",
  "foster_parent",
  "guardian",
  "person_acting_in_place_of_parent",
  "surrogate_parent",
  "self_adult_student",
] as const;
export type LegalPartyType = (typeof LEGAL_PARTY_TYPES)[number];

export const LEGAL_PARTY_TYPE_LABEL: Record<LegalPartyType, string> = {
  biological_parent: "Biological parent",
  adoptive_parent: "Adoptive parent",
  foster_parent: "Foster parent",
  guardian: "Legal guardian",
  person_acting_in_place_of_parent: "Person acting in place of parent",
  surrogate_parent: "Surrogate parent (§300.519)",
  self_adult_student: "Adult student (rights transferred)",
};

// Type guard used by the surrogate-needs query to decide whether a
// student has a "fully-vetted" legal party on file.
const CANONICAL_TYPES: ReadonlySet<string> = new Set(LEGAL_PARTY_TYPES);

export function isCanonicalPartyType(s: unknown): s is LegalPartyType {
  return typeof s === "string" && CANONICAL_TYPES.has(s);
}
