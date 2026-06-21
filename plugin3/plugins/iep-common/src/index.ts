/**
 * @keystone/plugin-iep-common — the IEP document + §300.321(a)(4) signing
 * contract. The IEP is a document (type "iep") whose body sections live in the
 * profile; signature slots live in doc_signatures (provisioned by the ARD's
 * signAgreement). The IEP has no machine of its own — its lifecycle IS the paired
 * ARD's: it is EDITABLE only while the ARD is pre-adjournment, SIGNABLE only while
 * the ARD is adjourned_recording, and goes "active" when the ARD does. Pure.
 */
import { z } from "zod";
import { all, any, edge, equals, kindIn, policy, principalId, target, type Policy } from "@keystone/rights";
import { matterAccessExpr } from "@keystone/plugin-matter-common";
import { DirectoryPredicate } from "@keystone/plugin-directory-common";

export const IEP_PLUGIN_ID = "iep";
export const IEP_DOC_TYPE = "iep";

// ── the §300.320(a)–(b) document model (P6: the body stops being a blob) ─────
/**
 * The federal IEP content core, kept COARSE on purpose (one free-text section
 * per §300.320(a) element — the rich per-section editors are UI work, and a
 * state overlay arrives as config presence/labels only when a second state
 * model is actually demanded; this is not a form-builder).
 */
export const IEP_SECTION_KEYS = [
  "presentLevels", //   §300.320(a)(1) — PLAAFP
  "goals", //           §300.320(a)(2) — measurable annual goals
  "progressReporting", // §300.320(a)(3)
  "services", //        §300.320(a)(4)+(7) — services incl. frequency/duration
  "lre", //             §300.320(a)(5) — extent NOT with nondisabled peers
  "assessments", //     §300.320(a)(6) — accommodations on state/district tests
  "accommodations", //  supplementary aids & program modifications
  "placement", //       the PL1 placement DECISION (§300.114 LRE continuum) — documented
  //                    on the instrument the ARD signs, so the decision is executed
  //                    with the IEP rather than recorded off to the side
  "transition", //      §300.320(b) — postsecondary transition (when in effect)
] as const;
export type IepSectionKey = (typeof IEP_SECTION_KEYS)[number];

/** Plain-language section labels (render verbatim on family surfaces). */
export const IEP_SECTION_LABELS: Record<IepSectionKey, string> = {
  presentLevels: "Where the student is now",
  goals: "This year's goals",
  progressReporting: "How progress will be shared",
  services: "Services and supports",
  lre: "Time with general-education peers",
  assessments: "Testing accommodations",
  accommodations: "Classroom accommodations",
  placement: "Where services happen (the placement decision)",
  transition: "Planning for life after school",
};

/**
 * The IEP body: every section a free-text string, UNKNOWN sections rejected
 * (`strict`) — that's the teeth that make the body schema'd rather than a
 * blob. All optional: a draft starts empty; COMPLETENESS is a workflow gate
 * (the ARD/readiness path), not a write gate.
 */
export const IepSections = z
  .object(Object.fromEntries(IEP_SECTION_KEYS.map((k) => [k, z.string().optional()])) as Record<IepSectionKey, z.ZodOptional<z.ZodString>>)
  .strict();
export type IepSections = z.infer<typeof IepSections>;

/** The full IEP document profile (the registered document model validates this on every write). */
export const IepProfile = z.object({ body: IepSections.optional() }).strict();
export type IepProfile = z.infer<typeof IepProfile>;

/** §300.321(a)(4) federal required signers; gen_ed_teacher is conditional (gen-ed placement). */
export const FEDERAL_REQUIRED_SIGNERS = ["parent", "lea_representative", "special_ed_teacher"] as const;

/** Which signer ROLE each persona kind may sign as (the §300.321 signing gate). */
export const SIGN_ROLE_BY_KIND: Readonly<Record<string, string>> = {
  family: "parent",
  student: "student",
  administrator: "lea_representative",
  special_ed_teacher: "special_ed_teacher",
  gen_ed_teacher: "gen_ed_teacher",
  evaluator: "evaluator",
  case_manager: "case_manager",
};

// ── policies ─────────────────────────────────────────────────────────────────
/** Edit the body: administrator, or a case manager WITH a CASE_MANAGES edge to the matter. */
export const iepUpdateSectionsPolicy: Policy = policy(
  "iep.updateSections",
  any(
    kindIn("administrator"),
    all(kindIn("case_manager"), edge(DirectoryPredicate.CASE_MANAGES, principalId, target("matterId"))),
  ),
);
export const iepCreatePolicy: Policy = policy("iep.create", iepUpdateSectionsPolicy.requires);

/**
 * Sign as a role: the signer's persona kind must map to the role being signed
 * (kind↔role), AND the signer must have matter access. The router signs the
 * caller's OWN slot (partyId = ctx.principal.id), so identity is enforced there.
 */
export const iepSignAsRolePolicy: Policy = policy(
  "iep.signAsRole",
  all(
    matterAccessExpr,
    any(
      all(kindIn("family"), equals(target("role"), "parent")),
      all(kindIn("student"), equals(target("role"), "student")),
      all(kindIn("administrator"), equals(target("role"), "lea_representative")),
      all(kindIn("special_ed_teacher"), equals(target("role"), "special_ed_teacher")),
      all(kindIn("gen_ed_teacher"), equals(target("role"), "gen_ed_teacher")),
      all(kindIn("evaluator"), equals(target("role"), "evaluator")),
      all(kindIn("case_manager"), equals(target("role"), "case_manager")),
    ),
  ),
);

export const IEP_TOPIC = "iep/notices";

// ── tRPC inputs ──────────────────────────────────────────────────────────────
export const CreateIepInput = z.object({ matterId: z.string().min(1), title: z.string().min(1).max(200) });
export type CreateIepInput = z.infer<typeof CreateIepInput>;

/** A partial body merge — only the schema'd §300.320(a) sections (P6: no free-form blob). */
export const UpdateSectionsInput = z.object({
  iepId: z.string().min(1),
  sections: IepSections,
});
export type UpdateSectionsInput = z.infer<typeof UpdateSectionsInput>;

export const SignAsRoleInput = z.object({
  iepId: z.string().min(1),
  role: z.string().min(1),
  posture: z.enum(["agree", "agree_with_exceptions", "disagree"]),
  signatureBlob: z.string().optional(),
});
export type SignAsRoleInput = z.infer<typeof SignAsRoleInput>;

export const IepIdInput = z.object({ iepId: z.string().min(1) });
export type IepIdInput = z.infer<typeof IepIdInput>;

/** Revoke YOUR OWN current signature on a role (the slot opens again; the act history keeps the signing). */
export const RevokeSignatureInput = z.object({ iepId: z.string().min(1), role: z.string().min(1) });
export type RevokeSignatureInput = z.infer<typeof RevokeSignatureInput>;

export interface IepSignatureView {
  readonly partyId: string;
  readonly role: string;
  readonly signedAt: string | null;
  readonly posture: string | null;
  /** The IEP version (versionN) the current signing covers; null while unsigned. */
  readonly signedVersionN: number | null;
  /** The current signing covers a superseded version — it no longer binds; re-sign. */
  readonly stale: boolean;
  /** The latest act is a revocation (the slot is open again). */
  readonly revokedAt: string | null;
}

// ── readiness (the merge-box gate checklist) ──────────────────────────────────
/**
 * One requirement on the road to an IEP taking effect — derived SERVER-SIDE from
 * the matter's workflow rows + the signature roster, ordered cheap-first. The
 * label/detail are plain language (they render on family surfaces verbatim);
 * `satisfied` is the gate. Stage gates (consent/evaluation/eligibility) appear
 * only when that workflow exists on the matter — the report never claims a
 * requirement the system isn't actually tracking.
 */
export interface ReadinessGate {
  readonly id: string;
  readonly label: string;
  readonly satisfied: boolean;
  /** Plain-language status ("Awaiting the family's response", "2 of 3 signed"). */
  readonly detail?: string;
}

/**
 * "Can this IEP take effect, and what exactly is missing" — ONE derived answer
 * shared by the UI (the merge box renders it verbatim) and the signing flow
 * (signAsRole's window gate is the same derivation), so afford and enforce
 * cannot drift.
 */
export interface ReadinessReport {
  /** Every gate satisfied (an active IEP reports true with all gates green). */
  readonly ready: boolean;
  readonly gates: readonly ReadinessGate[];
}

/** A person on the matter team (a directory edge) — the conversation's roster source. */
export interface IepCollaboratorView {
  readonly personId: string;
  readonly predicate: string;
}

export interface IepView {
  readonly id: string;
  readonly matterId: string;
  readonly state: string;
  readonly title: string;
  readonly sections: Readonly<Record<string, unknown>>;
  readonly signatures: readonly IepSignatureView[];
  /** The matter team (directory edges) — the conversation's participant roster. */
  readonly collaborators: readonly IepCollaboratorView[];
  readonly allSigned: boolean;
  /**
   * Is a paired ARD in its signature-collection window (adjourned_recording)?
   * The signing affordance: signAsRole is accepted only while this is true, so
   * the merge box surfaces the Sign control only then.
   */
  readonly signingOpen: boolean;
  /** The gate checklist — what must happen for this IEP to take effect. */
  readonly readiness: ReadinessReport;
}
