/**
 * Legal-party-of-student abstraction.
 *
 * ADR-0007 replaces the prior `studentGuardians` table with typed
 * `IS_LEGAL_PARTY_FOR` edges in `graph_edges`. A party is biological /
 * adoptive / foster parent, guardian, person-acting-in-place-of-parent,
 * surrogate parent, or self-adult-student.
 *
 * This module is the integrity layer over those edges:
 *   - resolveLegalParties(studentId, edges, asOf): who is currently a legal
 *     party for this student?
 *   - validateSurrogateAppointment(edge): for IS_LEGAL_PARTY_FOR edges where
 *     partyType=surrogate_parent, the metadata must record the §300.519
 *     trigger condition + appointer + selection-criteria check.
 *   - validateAdultStudentTransition(edge): for partyType=self_adult_student,
 *     metadata must record §300.520 transfer-of-rights date + dual-notice
 *     delivery to both the student and the (former) parents.
 */

import type { GraphEdge, PartyType } from "@/types/graph";

export type LegalPartyEdge = GraphEdge & {
  predicate: "IS_LEGAL_PARTY_FOR";
  subjectKind: "person";
  objectKind: "student";
};

export interface LegalPartyMetadata {
  partyType: PartyType;
  /** §300.519: required when partyType=surrogate_parent. */
  surrogate?: SurrogateMetadata;
  /** §300.520: required when partyType=self_adult_student. */
  adultStudent?: AdultStudentMetadata;
}

export interface SurrogateMetadata {
  trigger:
    | "no_parent_identifiable"
    | "parent_not_locatable"
    | "ward_of_state"
    | "unaccompanied_homeless_youth";
  appointedAt: string; // ISO date
  appointedBy: string; // personId of the appointer
  /** §300.519(d)(2)(i-iv) checklist — each prong attested true. */
  selectionCriteria: {
    notLeaEmployee: boolean;
    noPersonalOrProfessionalConflict: boolean;
    hasKnowledgeAndSkills: boolean;
    notLeaContractor: boolean;
  };
}

export interface AdultStudentMetadata {
  rightsTransferredAt: string; // ISO date — §300.520(a)(1)
  noticeProvidedToBothAt: string; // ISO date — §300.520(a)(3)
  /** §300.520(b): if a court or other formal mechanism limits the transfer. */
  supportedDecisionMakingAgreementId?: string;
}

// ----- edge filtering -----

export function isLegalPartyEdge(e: GraphEdge): e is LegalPartyEdge {
  return (
    e.predicate === "IS_LEGAL_PARTY_FOR" &&
    e.subjectKind === "person" &&
    e.objectKind === "student"
  );
}

/** Active legal-party edges for `studentId` at `asOf`. */
export function resolveLegalParties(
  studentId: string,
  edges: GraphEdge[],
  asOf: Date = new Date(),
): LegalPartyEdge[] {
  return edges.filter(
    (e): e is LegalPartyEdge =>
      isLegalPartyEdge(e) && e.objectId === studentId && isActive(e, asOf),
  );
}

/** Read the partyType qualifier from a legal-party edge's metadata. */
export function readPartyType(e: LegalPartyEdge): PartyType | null {
  const meta = readMetadata(e);
  return meta?.partyType ?? null;
}

export function readMetadata(e: LegalPartyEdge): LegalPartyMetadata | null {
  // GraphEdge in @/types/graph doesn't yet expose `metadata`; the row in
  // graph_edges carries it as jsonb. Callers that fetch with .metadata
  // included can pass it through; this helper tolerates either shape.
  const m = (e as unknown as { metadata?: LegalPartyMetadata }).metadata;
  return m ?? null;
}

// ----- validators -----

export type ValidationResult =
  | { ok: true }
  | { ok: false; reason: string };

/**
 * §300.519 — surrogate-parent appointment must record the trigger, the
 * appointment date, the appointer, and attest the four selection-criteria
 * prongs.
 */
export function validateSurrogateAppointment(
  edge: LegalPartyEdge,
): ValidationResult {
  const meta = readMetadata(edge);
  if (!meta) return fail("missing legal-party metadata");
  if (meta.partyType !== "surrogate_parent") {
    return fail("partyType is not surrogate_parent — surrogate validator not applicable");
  }
  const s = meta.surrogate;
  if (!s) return fail("missing surrogate metadata block");
  if (!s.trigger) return fail("missing §300.519 trigger condition");
  if (!s.appointedAt) return fail("missing appointedAt date");
  if (!s.appointedBy) return fail("missing appointedBy personId");
  if (!s.selectionCriteria) return fail("missing §300.519(d)(2) selection-criteria attestation");
  const c = s.selectionCriteria;
  if (!c.notLeaEmployee) return fail("§300.519(d)(2)(i) — surrogate must not be LEA employee");
  if (!c.noPersonalOrProfessionalConflict)
    return fail("§300.519(d)(2)(ii) — surrogate must have no conflict of interest");
  if (!c.hasKnowledgeAndSkills)
    return fail("§300.519(d)(2)(iii) — surrogate must have knowledge/skills to represent student");
  if (!c.notLeaContractor)
    return fail("§300.519(d)(2)(iv) — surrogate must not be LEA contractor");
  return ok();
}

/**
 * §300.520 — when a student reaches age of majority (18 in TX), rights
 * transfer to the student. Metadata must record the transfer date AND that
 * notice was delivered to both the (former) parent(s) and the student.
 */
export function validateAdultStudentTransition(
  edge: LegalPartyEdge,
): ValidationResult {
  const meta = readMetadata(edge);
  if (!meta) return fail("missing legal-party metadata");
  if (meta.partyType !== "self_adult_student") {
    return fail("partyType is not self_adult_student — transition validator not applicable");
  }
  const a = meta.adultStudent;
  if (!a) return fail("missing adultStudent metadata block");
  if (!a.rightsTransferredAt)
    return fail("§300.520(a)(1) — missing rights-transfer date");
  if (!a.noticeProvidedToBothAt)
    return fail("§300.520(a)(3) — notice must be provided to BOTH the parent and the student");
  return ok();
}

/**
 * Drive selection of who acts as the legal party at a moment in time.
 * Returns the highest-priority active party. If multiple parents are
 * active, returns them all (caller decides UI presentation).
 *
 * Priority on conflict:
 *   self_adult_student > court-appointed guardian / surrogate >
 *   biological/adoptive parents > foster parents > person-acting-in-place-of.
 */
export function rankLegalParties(edges: LegalPartyEdge[]): LegalPartyEdge[] {
  const order: PartyType[] = [
    "self_adult_student",
    "guardian",
    "surrogate_parent",
    "biological_parent",
    "adoptive_parent",
    "foster_parent",
    "person_acting_in_place_of_parent",
  ];
  return [...edges].sort((a, b) => {
    const ta = readPartyType(a);
    const tb = readPartyType(b);
    const ia = ta ? order.indexOf(ta) : order.length;
    const ib = tb ? order.indexOf(tb) : order.length;
    return ia - ib;
  });
}

/**
 * §300.520(a): once rights transfer, the parent is no longer the
 * authoritative legal party for IEP decisions (subject to limited
 * exceptions). When a self_adult_student edge is active, parent edges
 * are still allowed to exist (notice copy goes to them) but the
 * decision-making party is the student.
 */
export function decisionMakingParty(
  edges: LegalPartyEdge[],
): LegalPartyEdge | null {
  const adult = edges.find((e) => readPartyType(e) === "self_adult_student");
  if (adult) return adult;
  const ranked = rankLegalParties(edges);
  return ranked[0] ?? null;
}

// ----- helpers -----

function isActive(e: GraphEdge, asOf: Date): boolean {
  if (e.startAt && new Date(e.startAt) > asOf) return false;
  if (e.endAt && new Date(e.endAt) < asOf) return false;
  return true;
}
function ok(): ValidationResult {
  return { ok: true };
}
function fail(reason: string): ValidationResult {
  return { ok: false, reason };
}
