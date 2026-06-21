"use server";

import {
  performMutation,
  progressReportEntrySavedMutation,
  progressReportFinalizedMutation,
  progressReportNarrativeUpdatedMutation,
} from "@iep/services";
import { revalidatePath } from "next/cache";
import { getServices } from "../../../../../../lib/composition";
import { getCurrentPersona } from "../../../../../../lib/persona";

export type ProgressActionState =
  | { ok: true; savedAt: string }
  | { ok: false; error: string }
  | undefined;

export async function saveEntryAction(
  studentId: string,
  iepVersionId: string,
  reportId: string,
  goalId: string,
  _prev: ProgressActionState,
  formData: FormData,
): Promise<ProgressActionState> {
  const persona = await getCurrentPersona();
  if (!persona) return { ok: false, error: "No active persona" };
  const services = await getServices();
  const status = formData.get("status");
  const narrativeRaw = formData.get("narrative");
  if (typeof status !== "string") {
    return { ok: false, error: "Pick a status before saving." };
  }
  const result = await performMutation({
    persona,
    services,
    rawInput: {
      iepVersionId,
      reportId,
      goalId,
      status,
      narrative: typeof narrativeRaw === "string" ? narrativeRaw : "",
    },
    mutation: progressReportEntrySavedMutation,
  });
  if (!result.ok) return { ok: false, error: result.error };
  revalidatePath(
    `/case-manager/students/${studentId}/progress-reports/${reportId}`,
  );
  return { ok: true, savedAt: new Date().toISOString() };
}

export async function updateNarrativeAction(
  studentId: string,
  iepVersionId: string,
  reportId: string,
  _prev: ProgressActionState,
  formData: FormData,
): Promise<ProgressActionState> {
  const persona = await getCurrentPersona();
  if (!persona) return { ok: false, error: "No active persona" };
  const services = await getServices();
  const narrative = formData.get("narrative");
  if (typeof narrative !== "string") {
    return { ok: false, error: "Narrative must be text." };
  }
  const result = await performMutation({
    persona,
    services,
    rawInput: { iepVersionId, reportId, narrative },
    mutation: progressReportNarrativeUpdatedMutation,
  });
  if (!result.ok) return { ok: false, error: result.error };
  revalidatePath(
    `/case-manager/students/${studentId}/progress-reports/${reportId}`,
  );
  return { ok: true, savedAt: new Date().toISOString() };
}

export async function finalizeReportAction(
  studentId: string,
  iepVersionId: string,
  reportId: string,
  _prev: ProgressActionState,
  formData: FormData,
): Promise<ProgressActionState> {
  const persona = await getCurrentPersona();
  if (!persona) return { ok: false, error: "No active persona" };
  const services = await getServices();
  const deliver = formData.get("deliver");
  const result = await performMutation({
    persona,
    services,
    rawInput: {
      iepVersionId,
      reportId,
      deliver: deliver === "true",
    },
    mutation: progressReportFinalizedMutation,
  });
  if (!result.ok) return { ok: false, error: result.error };
  revalidatePath(
    `/case-manager/students/${studentId}/progress-reports/${reportId}`,
  );
  revalidatePath(`/case-manager/students/${studentId}/progress-reports`);
  return { ok: true, savedAt: new Date().toISOString() };
}
