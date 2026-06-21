"use server";

import {
  evaluationReedUpsertedMutation,
  performMutation,
} from "@iep/services";
import { REED_AREAS } from "@iep/domain/evaluations";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getServices } from "../../../../../lib/composition";
import { getCurrentPersona } from "../../../../../lib/persona";

export type ReedActionState =
  | { ok: true }
  | { ok: false; error: string }
  | undefined;

// REED uses two structured JSON fields (attendeesJson, areasJson). The
// CLAUDE.md "Patterns" lesson on this exact form: client-side JSON
// payloads can't be filled by Playwright (React overwrites on next
// render). So the form sends raw fields; this action composes the JSON
// payloads server-side before handing them to performMutation.
export async function saveReedAction(
  evaluationId: string,
  _prev: ReedActionState,
  formData: FormData,
): Promise<ReedActionState> {
  const persona = await getCurrentPersona();
  if (!persona) return { ok: false, error: "No active persona" };
  const services = await getServices();

  const conductedAt = String(formData.get("conductedAt") ?? "");
  const parentInformedAtRaw = String(formData.get("parentInformedAt") ?? "");
  const rationaleRaw = String(formData.get("rationale") ?? "").trim();
  const attendeesRaw = String(formData.get("attendeesRaw") ?? "");

  // Parse attendees: each non-blank line is "Name, Role" (role optional).
  const attendees = attendeesRaw
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map((line) => {
      const idx = line.indexOf(",");
      if (idx === -1) return { displayName: line };
      const displayName = line.slice(0, idx).trim();
      const role = line.slice(idx + 1).trim();
      return role ? { displayName, role } : { displayName };
    })
    .filter((a) => a.displayName.length > 0);

  // Build areas object from per-area form fields.
  const areas: Record<
    string,
    { decision: string; rationale?: string }
  > = {};
  for (const area of REED_AREAS) {
    const decision = String(formData.get(`area_${area}_decision`) ?? "");
    if (!decision) continue;
    const rationale = String(formData.get(`area_${area}_rationale`) ?? "").trim();
    areas[area] = rationale
      ? { decision, rationale }
      : { decision };
  }

  const rawInput = {
    evaluationId,
    conductedAt,
    parentInformedAt:
      parentInformedAtRaw.length > 0 ? parentInformedAtRaw : undefined,
    rationale: rationaleRaw.length > 0 ? rationaleRaw : undefined,
    attendeesJson: JSON.stringify(attendees),
    areasJson: JSON.stringify(areas),
  };

  const result = await performMutation({
    persona,
    services,
    rawInput,
    mutation: evaluationReedUpsertedMutation,
  });
  if (!result.ok) return { ok: false, error: result.error };
  revalidatePath(`/specialist/evaluations/${evaluationId}`);
  revalidatePath(`/specialist`);
  redirect(`/specialist/evaluations/${evaluationId}?reed=saved`);
}
