/**
 * @keystone/plugin-document-common — the document primitive's shared contract.
 *
 * A document is a typed artifact attached to a matter (a PWN, an IEP, a meeting
 * notice). This package carries the universal Document/Version DTOs and the
 * load-bearing `document.read` policy — the FERPA read gate. Signatures,
 * disclosures, the doc-type registry, and renderers are deferred (lifted with
 * the doc-type plugins / surfaces that need them; the PWN write vertical needs
 * only documents + versions + this policy).
 */
import { all, any, edge, equals, kindIn, policy, principalId, target, type Policy } from "@keystone/rights";
import { DirectoryPredicate } from "@keystone/plugin-directory-common";

export const DOCUMENT_PLUGIN_ID = "document";

export interface Document {
  readonly id: string;
  readonly matterId: string;
  readonly type: string;
  readonly title: string;
  readonly profile: Readonly<Record<string, unknown>>;
  readonly state: string;
  readonly source: string;
  readonly authorPartyId: string;
  readonly previewLine: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface DocumentVersion {
  readonly id: string;
  readonly documentId: string;
  readonly versionN: number;
  readonly snapshot: Readonly<Record<string, unknown>>;
  readonly changeSummary: string | null;
  readonly createdByPartyId: string;
  readonly createdAt: string;
}

export interface CreateDocumentInput {
  readonly id: string;
  readonly matterId: string;
  readonly type: string;
  readonly title: string;
  readonly state: string;
  readonly source: string;
  readonly authorPartyId: string;
  readonly profile?: Readonly<Record<string, unknown>>;
  readonly previewLine?: string;
  readonly createdAt?: string;
  readonly updatedAt?: string;
}

export interface AddVersionInput {
  readonly documentId: string;
  readonly snapshot: Readonly<Record<string, unknown>>;
  readonly changeSummary?: string;
  readonly createdByPartyId: string;
  readonly at?: string;
}

/** §300.321(a)(4) signature posture. null on an unsigned/legacy slot. */
export type SignaturePosture = "agree" | "agree_with_exceptions" | "disagree";

/**
 * A signature slot's CURRENT state — the slot (the §300.321 requirement) merged
 * with its latest ACT (doc_signature_acts, append-only). signedAt/posture/
 * signedVersionN reflect the latest act when it is a `signed` act; after a
 * revocation they read null again (the slot is open) while the acts history
 * keeps every prior signing.
 */
export interface DocumentSignature {
  readonly id: string;
  readonly documentId: string;
  readonly partyId: string;
  readonly role: string;
  readonly requiredBy: string | null;
  readonly signedAt: string | null;
  readonly signatureBlob: string | null;
  readonly posture: SignaturePosture | null;
  /**
   * The document version (versionN) in force when the current act was signed —
   * the exact snapshot it covers. Null while unsigned. A later edit creates a
   * new version this act does NOT cover (the frozen-signed-version invariant —
   * a changed IEP needs new signatures, §300.324 / ESIGN §7001(d)).
   */
  readonly signedVersionN: number | null;
  /**
   * The current signed act covers a version BELOW the document's head — it no
   * longer binds (re-signing is required and allowed). Always false while
   * unsigned/revoked.
   */
  readonly stale: boolean;
  /** When the latest act is a revocation: its timestamp (the slot is open again). */
  readonly revokedAt: string | null;
}

export type SignatureActKind = "signed" | "revoked";

/** One row of the append-only signature record — never updated, never deleted. */
export interface SignatureAct {
  readonly id: number;
  readonly slotId: string;
  readonly documentId: string;
  readonly partyId: string;
  readonly role: string;
  readonly kind: SignatureActKind;
  readonly posture: SignaturePosture | null;
  readonly signatureBlob: string | null;
  readonly signedVersionN: number | null;
  readonly at: string;
}

export interface RevokeSignatureInput {
  readonly documentId: string;
  readonly partyId: string;
  readonly role: string;
  readonly at?: string;
}

export interface CreateSignatureRequirementInput {
  readonly documentId: string;
  readonly partyId: string;
  readonly role: string;
  readonly requiredBy?: string;
}

export interface SignDocumentInput {
  readonly documentId: string;
  readonly partyId: string;
  readonly role: string;
  readonly posture: SignaturePosture;
  readonly signatureBlob?: string;
  readonly at?: string;
}

/** Document classification (the doc-type registry's coarse FERPA/retention bucket). */
export type DocumentClassification = "A_legal" | "B_communication" | "C_curriculum" | "D_reference";

export interface DocumentTypeDefinition {
  readonly id: string;
  readonly label: string;
  readonly classification: DocumentClassification;
}

// ── the document-model registry contract (P6: content stops being a blob) ─────
/**
 * The minimal validator shape a model carries — structurally satisfied by any
 * zod schema (`safeParse`), declared here so this package stays zod-agnostic
 * at the seam (the per-type schemas live in each doc-type's own -common).
 */
export interface ProfileValidator {
  safeParse(value: unknown): { readonly success: boolean; readonly error?: { readonly message: string } };
}

/**
 * A registered document MODEL: a doc type plus the zod schema its PROFILE must
 * satisfy. Doc-type plugins register one at init (documents.registerModel);
 * from then on EVERY write of that type — createDocument, updateDocumentProfile,
 * and each version snapshot's `profile` — validates against it and throws on
 * mismatch. Types with no registered model are untouched (prototyping mode for
 * new types); registering the model is the moment a type's content stops being
 * an untyped blob. Deliberately NOT a form-builder: the schema is the coarse
 * federal core; state variation arrives as config values and (only when a
 * second state model is actually demanded) per-state presence/label overlays.
 */
export interface DocumentModel extends DocumentTypeDefinition {
  readonly profileSchema: ProfileValidator;
  /**
   * Where the document's BODY sections live in the profile: a key ("body" for
   * the IEP) or undefined when the section fields sit flat on the profile
   * (PWN, meeting notice). Consumed by the print renderer (P7a).
   */
  readonly bodyKey?: string;
  /**
   * Section key → plain-language label, in RENDER ORDER — the same labels the
   * composer shows. A model without labels renders generically (key as label).
   */
  readonly sectionLabels?: Readonly<Record<string, string>>;
}

/**
 * The states in which a document is considered SHARED with family/student. This
 * is an ALLOWLIST (default-deny): any state NOT here — every draft/in-progress/
 * internal/pre-share state — is hidden from family/student by omission, so a new
 * pre-share state fails SAFE. Adding a state here is a deliberate FERPA decision.
 */
export const POST_SHARE_STATES = [
  // The §300.322 presentation: adjournment-for-signatures IS the share moment —
  // the family signs what they read, so the signing window must be readable.
  "pending_signatures",
  "finalized",
  "active",
  // §300.300 partial consent: the accepted portions are in force — the family
  // must be able to read the plan being (partially) implemented.
  "active_with_exceptions",
  // The family DECLINED this document after it was shared — they keep access to
  // the record of what they declined (hiding it would erase their own response).
  "rejected",
  "sent",
  "acknowledged",
  "objected",
  "voided",
  "requested",
  "granted",
  "refused",
  "revoked",
] as const;

const toMatter = (predicate: string) => edge(predicate, principalId, target("matterId"));

/**
 * document.read — the FERPA read gate. Faithful to plugin2:
 *   - the AUTHOR always reads their own document;
 *   - administrator / auditor bypass;
 *   - school staff read with a CASE_MANAGES|TEACHES|EVALUATES team edge;
 *   - family / student read ONLY with a GUARDIAN_OF|IS_STUDENT edge AND only
 *     when the document is in a POST-SHARE state (the allowlist) — a draft/
 *     pre-share document is never visible to them.
 *
 * Edge + state clauses are fail-closed: callers must pass the principal's edges
 * and `target.state`/`target.authorPartyId`/`target.matterId`, or the gated
 * branches are undecidable → deny.
 */
export const documentReadPolicy: Policy = policy(
  "document.read",
  any(
    equals(principalId, target("authorPartyId")),
    kindIn("administrator", "auditor"),
    all(
      kindIn("case_manager", "special_ed_teacher", "gen_ed_teacher", "evaluator", "related_service_provider"),
      any(
        toMatter(DirectoryPredicate.CASE_MANAGES),
        toMatter(DirectoryPredicate.TEACHES),
        toMatter(DirectoryPredicate.EVALUATES),
      ),
    ),
    all(
      kindIn("family", "student"),
      any(toMatter(DirectoryPredicate.GUARDIAN_OF), toMatter(DirectoryPredicate.IS_STUDENT)),
      any(...POST_SHARE_STATES.map((s) => equals(target("state"), s))),
    ),
  ),
);
