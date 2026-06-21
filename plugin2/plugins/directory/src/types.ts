import type { Persona, PersonaKind } from "@plugin/core";

export interface Party {
  readonly id: string;
  readonly displayName: string;
  readonly kind: PersonaKind;
   
  readonly role: string;
   
  readonly initials: string;
   
  readonly personaCapable: boolean;
  // Stamped by the DirectoryApi on the way out: true for district-
  // configured (seed) parties, false for runtime-added ones. Source of
  // truth for "is this editable in-app" (the store only mutates
  // runtime-added rows). Distinct from personaCapable, which is derived
  // from kind and is NOT a seed-vs-runtime signal.
  readonly isSeed?: boolean;
}

 
export type MatterEdgeKind =
  | "case_manager"
  | "family"
  | "teacher"
  | "student"
  // The school psychologist / evaluator assigned to a student's evaluation
  // cycle. directory.EVALUATES is the evaluator's access basis in both
  // matter.read and document.read, so without this edge-kind no action path
  // could create the edge and an evaluator added at runtime had no access.
  | "evaluator";

export interface DirectoryEdgeView {
  readonly id: string;
  readonly predicate: string;
  readonly partyId: string;
  readonly matterId: string;
  readonly startAt: string | null;
  readonly endAt: string | null;
  readonly grantedBy: string | null;
}

export interface DirectoryApi {
   
  list(): readonly Party[];
   
  listPersonas(): readonly Persona[];
   
  getById(id: string): Party | undefined;
  // Batch lookup preserving input order. Resolves seed parties from
  // the in-memory index for free; queries the added-persons store AT
  // MOST ONCE (only if some id isn't a seed party) instead of once per
  // id — avoids an N+1 when a caller maps getById over a list that
  // includes runtime-added persons. Missing ids are dropped.
  getByIds(ids: readonly string[]): readonly Party[];

  listPartyIdsForMatter(
    matterId: string,
    kinds?: readonly MatterEdgeKind[],
  ): readonly string[];
   
  listEdgesForParty(
    partyId: string,
    kinds?: readonly MatterEdgeKind[],
  ): readonly DirectoryEdgeView[];
}
