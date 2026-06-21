import { transitionUpsertSchema } from "@iep/domain/forms";
import {
  FEDERAL_POSTSECONDARY_DOMAIN_KEYS,
  TEXAS_TRANSITION_ISSUE_KEYS,
  type FederalPostsecondaryDomainKey,
  type TexasTransitionIssueKey,
  type TransitionConsiderationState,
} from "@iep/domain/transition";
import type { EmitAuditInput } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition } from "../types";

// Enforces OBL-013 (transition goals age 14+), OBL-030 (state
// transition consideration — 10 issues), OBL-031 (federal
// postsecondary 4-domain goals at age 16). The schema's
// TEXAS_TRANSITION_ISSUE_KEYS + FEDERAL_POSTSECONDARY_DOMAIN_KEYS
// pin the closed sets the validator runs against.

type TransitionUpsertedServices = Pick<
  Services,
  "db" | "audit" | "transitions" | "rights"
>;

type TransitionUpsertedOutput = {
  studentId: string;
  iepId: string;
  before: TransitionConsiderationState | null;
  after: TransitionConsiderationState;
};

const TEXAS_KEYS = new Set<string>(TEXAS_TRANSITION_ISSUE_KEYS);
const FEDERAL_KEYS = new Set<string>(FEDERAL_POSTSECONDARY_DOMAIN_KEYS);

interface TexasEntry { considered: boolean; rationale?: string }
interface FederalEntry { addressed: boolean; goalRefs: string[]; measurableGoal?: string }

// Strict-parse to the closed taxonomy. Unknown keys are dropped to
// prevent the client from smuggling arbitrary jsonb into
// ieps.metadata.transitionConsideration.
function parsePayload(raw: string): Omit<TransitionConsiderationState, "updatedAt" | "updatedBy"> | null {
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const obj = parsed as Record<string, unknown>;

    const texasIn = (obj.texasIssues ?? {}) as Record<string, unknown>;
    const texasIssues: TransitionConsiderationState["texasIssues"] = {};
    for (const k of Object.keys(texasIn)) {
      if (!TEXAS_KEYS.has(k)) continue;
      const entry = texasIn[k] as Record<string, unknown> | undefined;
      if (!entry || typeof entry !== "object") continue;
      const considered = entry.considered === true;
      const rationale =
        typeof entry.rationale === "string" && entry.rationale.trim().length > 0
          ? entry.rationale.trim().slice(0, 2000)
          : undefined;
      const value: TexasEntry = rationale ? { considered, rationale } : { considered };
      texasIssues[k as TexasTransitionIssueKey] = value;
    }

    const federalIn = (obj.federalDomains ?? {}) as Record<string, unknown>;
    const federalDomains: TransitionConsiderationState["federalDomains"] = {};
    for (const k of Object.keys(federalIn)) {
      if (!FEDERAL_KEYS.has(k)) continue;
      const entry = federalIn[k] as Record<string, unknown> | undefined;
      if (!entry || typeof entry !== "object") continue;
      const addressed = entry.addressed === true;
      const goalRefs = Array.isArray(entry.goalRefs)
        ? (entry.goalRefs as unknown[])
            .filter((g): g is string => typeof g === "string")
            .map((g) => g.slice(0, 64))
            .slice(0, 32)
        : [];
      const measurableGoal =
        typeof entry.measurableGoal === "string" &&
        entry.measurableGoal.trim().length > 0
          ? entry.measurableGoal.trim().slice(0, 2000)
          : undefined;
      const value: FederalEntry = measurableGoal
        ? { addressed, goalRefs, measurableGoal }
        : { addressed, goalRefs };
      federalDomains[k as FederalPostsecondaryDomainKey] = value;
    }
    return { texasIssues, federalDomains };
  } catch {
    return null;
  }
}

export const transitionUpsertedMutation: MutationDefinition<
  typeof transitionUpsertSchema,
  TransitionUpsertedOutput,
  TransitionUpsertedServices
> = {
  name: "transition.consideration_upserted",
  schema: transitionUpsertSchema,
  policy: ["case_manager", "administrator"],

  mutate: async (tx, services, input, persona) => {
    if (persona.kind !== "administrator") {
      const edges = await services.rights.loadActiveEdges(tx);
      if (!services.rights.canSeeStudent(persona, edges, input.studentId)) {
        throw new Error("forbidden");
      }
    }

    const payload = parsePayload(input.payloadJson);
    if (!payload) throw new Error("invalid consideration payload");
    const nextState: TransitionConsiderationState = {
      ...payload,
      updatedAt: new Date().toISOString(),
      updatedBy: persona.personId,
    };

    // Per-IEP advisory lock — read-modify-write of ieps.metadata jsonb
    // is otherwise vulnerable to concurrent overwrite under READ COMMITTED.
    await services.transitions.acquireIepLock(tx, input.iepId);
    const iep = await services.transitions.getIepById(tx, input.iepId);
    if (!iep) throw new Error("IEP not found");
    if (iep.studentId !== input.studentId) throw new Error("forbidden");
    const before = await services.transitions.getTransitionForIep(tx, input.iepId);
    const updated = await services.transitions.upsertTransitionForIep(
      tx,
      input.iepId,
      nextState,
    );
    if (!updated) throw new Error("IEP not found");
    return {
      studentId: input.studentId,
      iepId: input.iepId,
      before: before ?? null,
      after: nextState,
    };
  },

  audit: (output, _input, persona): EmitAuditInput[] => [
    {
      actorPersonId: persona.personId,
      action: "transition.consideration_upserted",
      resourceKind: "student",
      resourceId: output.studentId,
      metadata: { iepId: output.iepId },
      before: output.before ?? undefined,
      after: output.after,
    },
  ],
};
