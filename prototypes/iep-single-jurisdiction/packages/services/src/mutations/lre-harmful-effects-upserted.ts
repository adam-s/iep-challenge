import { lreHarmfulEffectsUpsertSchema } from "@iep/domain/forms";
import type {
  HarmfulEffectItem,
  LREHarmfulEffectsState,
} from "@iep/domain/lre";
import type { EmitAuditInput } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition } from "../types";

// OBL-027 — record the LRE harmful-effects analysis. The boilerplate-
// failure mode TEA called out is "ARD reviewed potential harmful
// effects" with no specifics; the per-side itemized lists let us
// distinguish a real analysis from rubber-stamping. Same shape contract
// as the other ieps.metadata.* upserts.

type LreUpsertedServices = Pick<
  Services,
  "db" | "audit" | "lreHarmfulEffects" | "transitions" | "rights"
>;

type LreUpsertedOutput = {
  studentId: string;
  iepId: string;
  before: LREHarmfulEffectsState | null;
  after: LREHarmfulEffectsState;
};

const MAX_ITEMS_PER_SIDE = 24;
const MAX_KIND = 80;
const MAX_DESCRIPTION = 2000;

function trim(value: unknown, max: number): string | undefined {
  if (typeof value !== "string") return undefined;
  const t = value.trim();
  return t.length > 0 ? t.slice(0, max) : undefined;
}

function parseItems(raw: unknown): HarmfulEffectItem[] {
  if (!Array.isArray(raw)) return [];
  const out: HarmfulEffectItem[] = [];
  for (const r of raw.slice(0, MAX_ITEMS_PER_SIDE)) {
    if (!r || typeof r !== "object") continue;
    const item = r as Record<string, unknown>;
    const kind = trim(item.kind, MAX_KIND) ?? "other";
    const description = trim(item.description, MAX_DESCRIPTION);
    if (!description) continue; // empty descriptions drop on the way in
    out.push({ kind, description });
  }
  return out;
}

function parsePayload(
  raw: string,
): Pick<
  LREHarmfulEffectsState,
  | "settingConsidered"
  | "studentEffects"
  | "serviceQualityEffects"
  | "mitigationsConsidered"
> | null {
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const obj = parsed as Record<string, unknown>;
    return {
      settingConsidered: trim(obj.settingConsidered, 1000),
      studentEffects: parseItems(obj.studentEffects),
      serviceQualityEffects: parseItems(obj.serviceQualityEffects),
      mitigationsConsidered: trim(obj.mitigationsConsidered, 4000),
    };
  } catch {
    return null;
  }
}

export const lreHarmfulEffectsUpsertedMutation: MutationDefinition<
  typeof lreHarmfulEffectsUpsertSchema,
  LreUpsertedOutput,
  LreUpsertedServices
> = {
  name: "iep.lre_harmful_effects_upserted",
  schema: lreHarmfulEffectsUpsertSchema,
  policy: ["case_manager", "administrator"],

  mutate: async (tx, services, input, persona) => {
    if (persona.kind !== "administrator") {
      const edges = await services.rights.loadActiveEdges(tx);
      if (!services.rights.canSeeStudent(persona, edges, input.studentId)) {
        throw new Error("forbidden");
      }
    }

    const payload = parsePayload(input.payloadJson);
    if (!payload) throw new Error("invalid LRE harmful-effects payload");

    await services.lreHarmfulEffects.acquireIepLock(tx, input.iepId);
    const iep = await services.transitions.getIepById(tx, input.iepId);
    if (!iep) throw new Error("IEP not found");
    if (iep.studentId !== input.studentId) throw new Error("forbidden");

    const before = await services.lreHarmfulEffects.getForIep(tx, input.iepId);
    const nextState: LREHarmfulEffectsState = {
      settingConsidered: payload.settingConsidered,
      studentEffects: payload.studentEffects,
      serviceQualityEffects: payload.serviceQualityEffects,
      mitigationsConsidered: payload.mitigationsConsidered,
      updatedAt: new Date().toISOString(),
      updatedBy: persona.personId,
    };
    const updated = await services.lreHarmfulEffects.upsertForIep(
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
      action: "iep.lre_harmful_effects_upserted",
      resourceKind: "student",
      resourceId: output.studentId,
      metadata: { iepId: output.iepId },
      before: output.before ?? undefined,
      after: output.after,
    },
  ],
};
