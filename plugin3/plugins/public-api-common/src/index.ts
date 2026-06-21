/**
 * @keystone/plugin-public-api-common — the OPEN READ API contract (P5's
 * openness story). tRPC stays internal (its types are erased and unversioned
 * by design — the wrong tool for a public promise); this package is the
 * versioned promise: explicit DTOs DERIVED from the same `-common` types the
 * app runs on (compile-time-checked below — a field rename upstream breaks
 * this package, never silently breaks an integrator), plus the token-manage
 * policy and the tRPC inputs for token administration.
 *
 * The access model has NO second authorization system: a token is bound to a
 * directory PERSON, the request resolves to that person as a normal Principal,
 * and the same rights policies + relationship edges that scope the SPA scope
 * the API. A family token sees exactly what that guardian sees in the app.
 */
import { z } from "zod";
import { kindIn, policy, type Policy } from "@keystone/rights";
import type { Matter } from "@keystone/plugin-matter-common";
import type { Document, DocumentSignature } from "@keystone/plugin-document-common";
import type { TimelineEvent } from "@keystone/plugin-messages-core-common";
import type { Person } from "@keystone/plugin-directory-common";

export const PUBLIC_API_PLUGIN_ID = "public";

/** The one supported version — path-versioned (`/api/public/v1/...`). */
export const PUBLIC_API_VERSION = "v1";

/** Bearer-token prefix (issuance returns `wpk_<secret>`; only a hash is stored). */
export const PUBLIC_TOKEN_PREFIX = "wpk_";

// ── the v1 DTOs (the versioned promise) ───────────────────────────────────────
/**
 * A matter, status-level. `identifiers` is DELIBERATELY omitted: it carries
 * SIS linkage (OneRoster sourcedIds) — internal plumbing, not part of the
 * public promise.
 */
export interface PublicMatter {
  readonly id: string;
  readonly type: string;
  readonly title: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

/**
 * A matter-rail milestone as the token's principal may see it — the SAME
 * emit-time sentence (title/detail) the app renders, already visibility-scoped
 * (a family token never receives a staff-only event). Actor/person ids are
 * omitted: the sentence is the promise, the internal ids are not.
 */
export interface PublicTimelineEvent {
  readonly id: string;
  readonly at: string;
  readonly title: string;
  readonly detail?: string;
}

/** A signature SLOT's status — role-level (who must sign), never the blob. */
export interface PublicSignatureStatus {
  readonly role: string;
  readonly signedAt: string | null;
  /** §300.321(a)(4) posture, when recorded (agree | agree_with_exceptions | disagree). */
  readonly posture: string | null;
  /**
   * True when the signing covers a SUPERSEDED version (the document changed
   * after this act — §300.324 requires a re-sign). The API must say "needs
   * re-signature" exactly where the app does, not "signed".
   */
  readonly stale: boolean;
}

/**
 * A document, status-level: lifecycle state + signature slots. Content
 * (profile/sections/preview) is NOT exposed in v1 — this is the
 * "document-status" DTO, not a records-transfer channel.
 */
export interface PublicDocument {
  readonly id: string;
  readonly type: string;
  readonly title: string;
  readonly state: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly signatures: readonly PublicSignatureStatus[];
}

/** Who the presented token acts as. */
export interface PublicPrincipal {
  readonly id: string;
  readonly kind: string;
  readonly displayName: string;
}

/** Every v1 error body: `{ error: { code, message } }`. */
export interface PublicApiError {
  readonly error: { readonly code: "unauthorized" | "not_found"; readonly message: string };
}

// ── compile-time derivation checks (DTO ⊆ the -common source types) ──────────
// If an upstream -common field these DTOs mirror is renamed or retyped, the
// assignments below stop compiling — the public promise can never drift silently.
type MustExtend<_A extends _B, _B> = true;
type _MatterDerives = MustExtend<Pick<Matter, "id" | "type" | "title" | "createdAt" | "updatedAt">, PublicMatter>;
type _DocumentDerives = MustExtend<
  Pick<Document, "id" | "type" | "title" | "state" | "createdAt" | "updatedAt"> & {
    signatures: readonly PublicSignatureStatus[];
  },
  PublicDocument
>;
type _SignatureDerives = MustExtend<
  Pick<DocumentSignature, "role" | "signedAt" | "stale">,
  Pick<PublicSignatureStatus, "role" | "signedAt" | "stale">
>;
type _EventDerives = MustExtend<Required<Pick<TimelineEvent, "id" | "at" | "title">>, Omit<PublicTimelineEvent, "detail">>;
type _PrincipalDerives = MustExtend<Pick<Person, "id" | "kind" | "displayName">, PublicPrincipal>;

// ── token administration (internal tRPC — NOT part of the public surface) ────
/** A stored token, as listed to administrators. The secret is never recoverable. */
export interface PublicApiTokenView {
  readonly id: string;
  /** The directory person the token acts as (kind resolved live at request time). */
  readonly personId: string;
  readonly label: string;
  readonly createdBy: string;
  readonly createdAt: string;
  readonly expiresAt: string;
  readonly revokedAt: string | null;
  readonly lastUsedAt: string | null;
}

/**
 * Kinds a token may NOT act as. administrator/auditor bypass the matter gate
 * (kindIn in matterReadPolicy/documentReadPolicy) — a bearer secret bound to
 * one would be a static, district-wide FERPA export credential. An integration
 * that needs broad reads gets a dedicated staff person with EXPLICIT matter
 * edges instead (visible, revocable, scoped). Relaxing this is a deliberate
 * human decision, not a config knob.
 */
export const PRIVILEGED_TOKEN_KINDS: ReadonlySet<string> = new Set(["administrator", "auditor", "system"]);

/** Token lifetime bounds (days) — every token EXPIRES; default one school year. */
export const TOKEN_MAX_DAYS = 365;

export const IssueTokenInput = z.object({
  /** Must be an ACTIVE, non-privileged directory person — the token acts as them. */
  personId: z.string().min(1),
  /** What this token is for (shown in the admin list, e.g. "District BI export"). */
  label: z.string().min(1).max(120),
  /** Lifetime in days (default and maximum: one year). */
  expiresInDays: z.number().int().min(1).max(TOKEN_MAX_DAYS).default(TOKEN_MAX_DAYS),
});
export type IssueTokenInput = z.infer<typeof IssueTokenInput>;

export const RevokeTokenInput = z.object({ tokenId: z.string().min(1) });
export type RevokeTokenInput = z.infer<typeof RevokeTokenInput>;

// ── policy ────────────────────────────────────────────────────────────────────
/** District-level credential administration — administrators only. */
export const publicTokenManagePolicy: Policy = policy("public.tokens.manage", kindIn("administrator"));
