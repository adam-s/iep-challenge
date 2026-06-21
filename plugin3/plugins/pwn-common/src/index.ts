/**
 * @keystone/plugin-pwn-common — the PWN (Prior Written Notice, §300.503) contract.
 *
 * PWN is the template vertical: a document on a matter whose lifecycle is an
 * xstate machine, gated by the §300.503(b) seven-field completeness floor. This
 * package is the shared truth both tiers agree on — the body fields + gate, the
 * state vocabulary, the policies (enforced server-side, afforded client-side),
 * and the zod tRPC inputs. Pure.
 */
import { z } from "zod";
import { all, kindIn, policy, type Policy } from "@keystone/rights";
import { matterAccessExpr } from "@keystone/plugin-matter-common";

export const PWN_PLUGIN_ID = "pwn";
/** The document type id PWN documents carry. */
export const PWN_DOC_TYPE = "pwn";
/** The workflow.machineId stored on the paired workflow row (single source of truth). */
export const PWN_MACHINE_ID = "pwn.pwn";

// ── §300.503(b): the seven content elements ──────────────────────────────────

/** The seven §300.503(b) content elements a PWN must contain. Source of truth. */
export const PWN_BODY_KEYS = [
  "proposedAction",
  "reasonForAction",
  "evaluationSources",
  "proceduralSafeguards",
  "parentResources",
  "alternativesConsidered",
  "otherFactors",
] as const;
export type PwnBodyKey = (typeof PWN_BODY_KEYS)[number];

/** Canonical (staff-register) labels — used in send-gate error messages. */
export const PWN_BODY_LABELS: Record<PwnBodyKey, string> = {
  proposedAction: "Proposed action",
  reasonForAction: "Basis for action",
  evaluationSources: "Evaluation sources",
  proceduralSafeguards: "Procedural-safeguards statement",
  parentResources: "Parent-help resources",
  alternativesConsidered: "Alternatives considered",
  otherFactors: "Other relevant factors",
};

/**
 * The PWN document profile (P6: the registered document model — validated on
 * EVERY write). The seven §300.503(b) elements, each free text, all optional
 * while drafting (completeness is the SEND gate below, not the write gate);
 * `strict` so an unknown key can never ride into a legal notice's body.
 */
export const PwnProfile = z
  .object(Object.fromEntries(PWN_BODY_KEYS.map((k) => [k, z.string().optional()])) as Record<PwnBodyKey, z.ZodOptional<z.ZodString>>)
  .strict();
export type PwnProfile = z.infer<typeof PwnProfile>;

/**
 * The §300.503 fields missing from a PWN profile — empty / whitespace / non-string
 * all count as missing. `[]` means complete (sendable). `otherFactors` is included:
 * §300.503(b)(7) requires a statement of any other factors, and "none" is a valid
 * non-empty answer the author must affirmatively record. This is the legal floor;
 * it is enforced at the SEND boundary, not just in the composer.
 */
export function missingPwnBodyFields(profile: Readonly<Record<string, unknown>>): readonly PwnBodyKey[] {
  return PWN_BODY_KEYS.filter((key) => {
    const v = profile[key];
    return typeof v !== "string" || v.trim().length === 0;
  });
}

// ── the lifecycle state vocabulary ───────────────────────────────────────────

/** The pwnFlow reachable states: drafted → sent → acknowledged|objected|voided. */
export const PWN_STATES = ["drafted", "sent", "acknowledged", "objected", "voided"] as const;
export type PwnState = (typeof PWN_STATES)[number];

// ── policies (isomorphic; each = a role AND matter access) ───────────────────

/** case_manager authors/sends/voids; matter access required (admin/auditor bypass that floor). */
export const pwnCreatePolicy: Policy = policy("pwn.create", all(kindIn("case_manager"), matterAccessExpr));
export const pwnSendPolicy: Policy = policy("pwn.send", all(kindIn("case_manager"), matterAccessExpr));
export const pwnVoidPolicy: Policy = policy("pwn.void", all(kindIn("case_manager"), matterAccessExpr));
/** case_manager OR administrator may edit a draft body (family responds, never edits). */
export const pwnUpdateBodyPolicy: Policy = policy(
  "pwn.updateBody",
  all(kindIn("case_manager", "administrator"), matterAccessExpr),
);
/** family acknowledges a notice they received. */
export const pwnAcknowledgePolicy: Policy = policy("pwn.acknowledge", all(kindIn("family"), matterAccessExpr));
/** family or the student (age of majority) may object. */
export const pwnObjectPolicy: Policy = policy("pwn.object", all(kindIn("family", "student"), matterAccessExpr));

/** The realtime topic a PWN lifecycle change publishes to (signal-only). */
export const PWN_TOPIC = "pwn/notices";

// ── tRPC inputs (zod-validated at the boundary) ──────────────────────────────

export const CreatePwnInput = z.object({
  matterId: z.string().min(1),
  title: z.string().min(1).max(200),
});
export type CreatePwnInput = z.infer<typeof CreatePwnInput>;

/** updateBody: the pwn id + any subset of the seven fields (each a string when present). */
export const UpdateBodyInput = z.object({
  pwnId: z.string().min(1),
  proposedAction: z.string().optional(),
  reasonForAction: z.string().optional(),
  evaluationSources: z.string().optional(),
  proceduralSafeguards: z.string().optional(),
  parentResources: z.string().optional(),
  alternativesConsidered: z.string().optional(),
  otherFactors: z.string().optional(),
});
export type UpdateBodyInput = z.infer<typeof UpdateBodyInput>;

/** The lifecycle-advancing mutations (send/acknowledge/object/void) all take just the id. */
export const PwnIdInput = z.object({ pwnId: z.string().min(1) });
export type PwnIdInput = z.infer<typeof PwnIdInput>;

/** The view DTO returned by getPwn / after a mutation. */
export interface PwnView {
  readonly id: string;
  readonly matterId: string;
  readonly title: string;
  readonly state: PwnState;
  readonly authorPartyId: string;
  readonly body: Partial<Record<PwnBodyKey, string>>;
  /** The §300.503 fields still missing (empty = sendable). */
  readonly missing: readonly PwnBodyKey[];
}
