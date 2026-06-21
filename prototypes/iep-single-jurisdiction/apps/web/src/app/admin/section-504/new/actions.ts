"use server";

import { formDataToObject } from "@iep/data";
import {
  performMutation,
  section504CreatedMutation,
} from "@iep/services";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getServices } from "../../../../lib/composition";
import { getCurrentPersona } from "../../../../lib/persona";

export type CreatePlanState =
  | { ok: true }
  | { ok: false; error: string }
  | undefined;

// Server action for §504 plan creation. The form posts the simple
// fields as FormData plus a `payloadJson` containing the nested
// accommodations + placementCommittee arrays (per the form module's
// convention — see packages/domain/src/forms/section-504-create.ts).
// We merge before handing to performMutation so the mutation's zod
// schema sees a single coherent input.

export async function createSection504PlanAction(
  _prev: CreatePlanState,
  formData: FormData,
): Promise<CreatePlanState> {
  const persona = await getCurrentPersona();
  if (!persona) return { ok: false, error: "No active persona" };
  const services = await getServices();

  const base = formDataToObject(formData) as Record<string, unknown>;
  const payloadRaw = formData.get("payloadJson");
  let payload: { accommodations?: unknown; placementCommittee?: unknown } = {};
  if (typeof payloadRaw === "string" && payloadRaw.length > 0) {
    try {
      payload = JSON.parse(payloadRaw);
    } catch {
      return { ok: false, error: "Form payload was malformed — please retry." };
    }
  }

  const merged = {
    ...base,
    accommodations: payload.accommodations ?? [],
    placementCommittee: payload.placementCommittee ?? [],
  };

  const result = await performMutation({
    persona,
    services,
    rawInput: merged,
    mutation: section504CreatedMutation,
  });
  if (!result.ok) return { ok: false, error: result.error };
  revalidatePath("/admin/section-504");
  redirect(`/admin/section-504/${result.data.planId}`);
}
