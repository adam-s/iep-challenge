"use server";

import type { ARDRequiredRole } from "@iep/domain/machines";
import {
  ardAttendanceRecordedMutation,
  ardConsensusReachedMutation,
  ardConvenedMutation,
  ardFinalizedMutation,
  ardNoticeSentMutation,
  ardReconvenedMutation,
  ardRecessStartedMutation,
  ardSignedMutation,
  ardSpecialFactorsRecordedMutation,
  performMutation,
} from "@iep/services";
import { revalidatePath } from "next/cache";
import { getServices } from "../../../../../lib/composition";
import { getCurrentPersona } from "../../../../../lib/persona";

export type PrepActionState =
  | { ok: true; verb: "notice_sent" | "convened" }
  | { ok: false; error: string }
  | undefined;

export type AttendActionState =
  | { ok: true; personId: string }
  | { ok: false; error: string; personId: string }
  | undefined;

export type ConsensusActionState =
  | { ok: true }
  | { ok: false; error: string }
  | undefined;

export async function sendNoticeAction(
  iepVersionId: string,
  meetingId: string,
  _prev: PrepActionState,
): Promise<PrepActionState> {
  const persona = await getCurrentPersona();
  if (!persona) return { ok: false, error: "No active persona" };
  const services = await getServices();
  const result = await performMutation({
    persona,
    services,
    rawInput: { iepVersionId },
    mutation: ardNoticeSentMutation,
  });
  if (!result.ok) return { ok: false, error: result.error };
  revalidatePath(`/case-manager/meetings/${meetingId}/prep`);
  revalidatePath(`/case-manager`);
  return { ok: true, verb: "notice_sent" };
}

export async function conveneMeetingAction(
  iepVersionId: string,
  meetingId: string,
  _prev: PrepActionState,
): Promise<PrepActionState> {
  const persona = await getCurrentPersona();
  if (!persona) return { ok: false, error: "No active persona" };
  const services = await getServices();
  const result = await performMutation({
    persona,
    services,
    rawInput: { iepVersionId },
    mutation: ardConvenedMutation,
  });
  if (!result.ok) return { ok: false, error: result.error };
  revalidatePath(`/case-manager/meetings/${meetingId}/prep`);
  revalidatePath(`/case-manager`);
  return { ok: true, verb: "convened" };
}

export async function consensusReachedAction(
  iepVersionId: string,
  meetingId: string,
  _prev: ConsensusActionState,
): Promise<ConsensusActionState> {
  const persona = await getCurrentPersona();
  if (!persona) return { ok: false, error: "No active persona" };
  const services = await getServices();
  const result = await performMutation({
    persona,
    services,
    rawInput: { iepVersionId },
    mutation: ardConsensusReachedMutation,
  });
  if (!result.ok) return { ok: false, error: result.error };
  revalidatePath(`/case-manager/meetings/${meetingId}/prep`);
  revalidatePath(`/case-manager`);
  return { ok: true };
}

export type SpecialFactorsActionState =
  | { ok: true }
  | { ok: false; error: string }
  | undefined;

// OBL-045 — record the six special-factor considerations.
export async function recordSpecialFactorsAction(
  iepVersionId: string,
  meetingId: string,
  _prev: SpecialFactorsActionState,
  formData: FormData,
): Promise<SpecialFactorsActionState> {
  const persona = await getCurrentPersona();
  if (!persona) return { ok: false, error: "No active persona" };
  const services = await getServices();
  const factorsRaw = formData.get("factors");
  let factors: Record<string, boolean> = {};
  if (typeof factorsRaw === "string" && factorsRaw.length > 0) {
    try {
      factors = JSON.parse(factorsRaw);
    } catch {
      return { ok: false, error: "Form payload was malformed — please retry." };
    }
  }
  const result = await performMutation({
    persona,
    services,
    rawInput: { iepVersionId, factors },
    mutation: ardSpecialFactorsRecordedMutation,
  });
  if (!result.ok) return { ok: false, error: result.error };
  revalidatePath(`/case-manager/meetings/${meetingId}/prep`);
  return { ok: true };
}

export type SignActionState =
  | { ok: true; agreement: "agree" | "disagree" | "agree_with_exceptions" }
  | { ok: false; error: string }
  | undefined;

// OBL-035 / OBL-037 — the acting persona signs their agreement
// posture. Signature stamps the attendance event; agreement is a
// separate, load-bearing field (a signed "disagree" blocks finalize
// per OBL-038, forcing OBL-019 recess).
export async function signAgreementAction(
  iepVersionId: string,
  meetingId: string,
  agreement: "agree" | "disagree" | "agree_with_exceptions",
  _prev: SignActionState,
): Promise<SignActionState> {
  const persona = await getCurrentPersona();
  if (!persona) return { ok: false, error: "No active persona" };
  const services = await getServices();
  const result = await performMutation({
    persona,
    services,
    rawInput: { iepVersionId, agreement },
    mutation: ardSignedMutation,
  });
  if (!result.ok) return { ok: false, error: result.error };
  revalidatePath(`/case-manager/meetings/${meetingId}/prep`);
  revalidatePath(`/case-manager`);
  return { ok: true, agreement };
}

export type RecessActionState =
  | { ok: true }
  | { ok: false; error: string }
  | undefined;

// OBL-019 — start the 10-school-day recess.
export async function startRecessAction(
  iepVersionId: string,
  meetingId: string,
  _prev: RecessActionState,
  formData: FormData,
): Promise<RecessActionState> {
  const persona = await getCurrentPersona();
  if (!persona) return { ok: false, error: "No active persona" };
  const services = await getServices();
  const dissentReason =
    typeof formData.get("dissentReason") === "string"
      ? (formData.get("dissentReason") as string)
      : "";
  const result = await performMutation({
    persona,
    services,
    rawInput: { iepVersionId, dissentReason },
    mutation: ardRecessStartedMutation,
  });
  if (!result.ok) return { ok: false, error: result.error };
  revalidatePath(`/case-manager/meetings/${meetingId}/prep`);
  revalidatePath(`/case-manager`);
  return { ok: true };
}

// OBL-019 follow-on — reconvene from recess.
export async function reconveneAction(
  iepVersionId: string,
  meetingId: string,
  _prev: RecessActionState,
): Promise<RecessActionState> {
  const persona = await getCurrentPersona();
  if (!persona) return { ok: false, error: "No active persona" };
  const services = await getServices();
  const result = await performMutation({
    persona,
    services,
    rawInput: { iepVersionId },
    mutation: ardReconvenedMutation,
  });
  if (!result.ok) return { ok: false, error: result.error };
  revalidatePath(`/case-manager/meetings/${meetingId}/prep`);
  revalidatePath(`/case-manager`);
  return { ok: true };
}

export type FinalizeActionState =
  | { ok: true }
  | { ok: false; error: string }
  | undefined;

// OBL-037 + OBL-045 + recordingGate — compile_deliberations. Locks the
// plan as the active version; the recording gate refuses if any
// required role hasn't signed with agreement OR if any required role
// signed `disagree` OR if the six special factors aren't recorded.
export async function finalizeMeetingAction(
  iepVersionId: string,
  meetingId: string,
  _prev: FinalizeActionState,
): Promise<FinalizeActionState> {
  const persona = await getCurrentPersona();
  if (!persona) return { ok: false, error: "No active persona" };
  const services = await getServices();
  const result = await performMutation({
    persona,
    services,
    rawInput: { iepVersionId },
    mutation: ardFinalizedMutation,
  });
  if (!result.ok) return { ok: false, error: result.error };
  revalidatePath(`/case-manager/meetings/${meetingId}/prep`);
  revalidatePath(`/case-manager`);
  return { ok: true };
}

export async function markAttendedAction(
  iepVersionId: string,
  meetingId: string,
  personId: string,
  requiredRole: ARDRequiredRole,
  _prev: AttendActionState,
): Promise<AttendActionState> {
  const persona = await getCurrentPersona();
  if (!persona) return { ok: false, error: "No active persona", personId };
  const services = await getServices();
  const result = await performMutation({
    persona,
    services,
    rawInput: { iepVersionId, personId, requiredRole, attended: true },
    mutation: ardAttendanceRecordedMutation,
  });
  if (!result.ok) return { ok: false, error: result.error, personId };
  revalidatePath(`/case-manager/meetings/${meetingId}/prep`);
  return { ok: true, personId };
}
