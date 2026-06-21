/**
 * @keystone/plugin-directory-common — the directory's shared vocabulary.
 *
 * The directory owns relationships. The two vocabularies below are the single
 * source of truth that OTHER plugins' policies reference (matter.read,
 * document.read, …): the relationship-predicate names and the persona-kind
 * names. Keeping them here (a pure package) lets those policy `-common` packages
 * import the constants instead of duplicating string literals that could drift.
 *
 * Pure constants/types — no drizzle, no rights, no hono.
 */

export const DIRECTORY_PLUGIN_ID = "directory";

/**
 * Namespace-qualified relationship predicates — the edge vocabulary. subject is
 * a person (party id), object is a matter/student id. Faithful to plugin2's
 * `PREDICATE_BY_EDGE_KIND` (the values are exact, e.g. "directory.GUARDIAN_OF").
 */
export const DirectoryPredicate = {
  /** party is the IEP case manager for the matter. */
  CASE_MANAGES: "directory.CASE_MANAGES",
  /** party is a legal guardian/parent of the student. */
  GUARDIAN_OF: "directory.GUARDIAN_OF",
  /** party is one of the student's teachers (sped or gen-ed). */
  TEACHES: "directory.TEACHES",
  /** party IS the student record (self-advocacy at the age of majority). */
  IS_STUDENT: "directory.IS_STUDENT",
  /** party is the evaluator/school psychologist for the student. */
  EVALUATES: "directory.EVALUATES",
} as const;
export type DirectoryPredicate = (typeof DirectoryPredicate)[keyof typeof DirectoryPredicate];

/** Human label for a predicate — the relationship a person holds to a matter (for UI rosters). */
export const PREDICATE_LABEL: Readonly<Record<string, string>> = {
  [DirectoryPredicate.CASE_MANAGES]: "Case manager",
  [DirectoryPredicate.GUARDIAN_OF]: "Guardian",
  [DirectoryPredicate.TEACHES]: "Teacher",
  [DirectoryPredicate.EVALUATES]: "Evaluator",
  [DirectoryPredicate.IS_STUDENT]: "Student",
};

/**
 * Persona-kind vocabulary — the `principal.kind` values policies gate on
 * (kindIn(...)). Faithful to plugin2's directory `personaKinds`. `system` is the
 * non-impersonatable actor (cron/ingestion/AI drafts).
 */
export const PERSONA_KINDS = [
  "case_manager",
  "special_ed_teacher",
  "gen_ed_teacher",
  "related_service_provider",
  "family",
  "student",
  "administrator",
  "evaluator",
  "auditor",
  "system",
] as const;
export type PersonaKind = (typeof PERSONA_KINDS)[number];

/**
 * How a guardian relates to the student — the §300.30 categories. Deliberately
 * small for now; extend as the journey needs (the attributes bag below grows
 * without a migration). Stored as a relationship attribute on the GUARDIAN_OF edge.
 */
export const GUARDIAN_RELATIONSHIPS = [
  "mother",
  "father",
  "legal_guardian",
  "foster_parent",
  "grandparent",
  "surrogate_parent",
  "other",
] as const;
export type GuardianRelationship = (typeof GUARDIAN_RELATIONSHIPS)[number];

/**
 * Editable attributes carried ON a relationship edge — the per-matter detail of a
 * relationship (vs. identity, which lives on the Person). Intentionally tiny to
 * start (just `relationship`); it's an open bag so fields (decision authority,
 * preferred language, …) can be added later without a schema migration. Persisted
 * as a JSON blob on `directory_edges`.
 */
export interface RelationshipAttributes {
  readonly relationship?: GuardianRelationship;
}

// ── provenance (the interop seam) ─────────────────────────────────────────────
/**
 * Where a directory row CAME FROM. `manual` rows are human-authored and NEVER
 * touched by a sync; rows owned by an external source (`oneroster`, later
 * `edfi`) are reconciled idempotently against that source — updated/soft-ended
 * by sync, never hand-edited out from under it. A source grants NO access by
 * itself: SIS-says-related only writes edges; the rights policies still decide
 * what an edge affords.
 */
export const DIRECTORY_SOURCES = ["manual", "oneroster", "edfi"] as const;
export type DirectorySource = (typeof DIRECTORY_SOURCES)[number];

/** A directory edge as stored — temporal (an edge is active only within [startAt, endAt)). */
export interface DirectoryEdge {
  readonly id: string;
  readonly predicate: string;
  /** the person (party) the relationship is FROM. */
  readonly subject: string;
  /** the matter/student the relationship is TO. */
  readonly object: string;
  readonly startAt: string | null;
  readonly endAt: string | null;
  readonly grantedBy: string | null;
  /** Editable per-relationship detail (e.g. a guardian's relationship type). */
  readonly attributes: RelationshipAttributes;
  /** Provenance: who owns this row (`manual` = human-authored, default). */
  readonly source: DirectorySource;
  /** The owning source's id for this relationship (null for manual rows). */
  readonly externalId: string | null;
  /** When a sync last confirmed this row against its source (null for manual). */
  readonly syncedAt: string | null;
}

/** Input to add (grant) an edge. `id` is generated when omitted; absent startAt = active immediately. */
export interface AddEdgeInput {
  readonly predicate: string;
  readonly subject: string;
  readonly object: string;
  readonly id?: string;
  readonly startAt?: string;
  readonly endAt?: string;
  readonly grantedBy?: string;
  readonly attributes?: RelationshipAttributes;
  /** Provenance (defaults: manual / no external id / never synced). */
  readonly source?: DirectorySource;
  readonly externalId?: string;
  readonly syncedAt?: string;
}

// ── People (the directory's person registry) ─────────────────────────────────
// A person is a human in the system — the SUBJECT of directory edges (a case
// manager, a parent/guardian, a teacher, the student). Until now people existed
// only as bare subject ids on edges; this is their first-class record, so the
// directory owns "people AND their relationships". Pure types here (matching
// AddEdgeInput's shape); the zod validation + the admin policy live in
// caseload-common (which owns the API surface). Identity lives on the person;
// relationship attributes (decision-making authority, primary contact) stay on
// the edge.

/**
 * A person of record. `kind` is their global persona kind (their job/role across
 * the system), distinct from the per-matter relationship an edge carries.
 * `active` is the soft-delete: a deactivated person stays (edges + history
 * intact) but is hidden from pickers — people are referenced, never hard-deleted.
 */
export interface Person {
  readonly id: string;
  readonly displayName: string;
  readonly kind: PersonaKind;
  readonly email: string | null;
  readonly active: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
  /** Provenance: who owns this record (`manual` = human-authored, default). */
  readonly source: DirectorySource;
  /** The owning source's id (e.g. a OneRoster sourcedId; null for manual). */
  readonly externalId: string | null;
  /** When a sync last confirmed this record (null for manual). */
  readonly syncedAt: string | null;
}

/** Fields to create a person. `id` is generated when omitted; `active` defaults true. */
export interface PersonDraft {
  readonly displayName: string;
  readonly kind: PersonaKind;
  readonly email?: string | null;
  readonly id?: string;
  readonly active?: boolean;
  /** Provenance (defaults: manual / no external id / never synced). */
  readonly source?: DirectorySource;
  readonly externalId?: string;
  readonly syncedAt?: string;
}

/** A partial update — any subset of the mutable fields (incl. `active` for soft delete).
 *  `source`/`externalId` are set at creation and never patched (ownership doesn't move). */
export interface PersonPatch {
  readonly displayName?: string;
  readonly kind?: PersonaKind;
  readonly email?: string | null;
  readonly active?: boolean;
  /** Stamped by sync when it confirms the record against its source. */
  readonly syncedAt?: string;
}

/** One page of the registry: the rows + the total count (for the pager). */
export interface PersonPage {
  readonly people: readonly Person[];
  readonly total: number;
}
