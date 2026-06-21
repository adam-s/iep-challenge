"use server";

// Next.js boundary shim — the meeting-notice.updateBody verb +
// policy live in plugin-meeting-notice. This file's only job is
// form-data → runHostServerAction dispatch + revalidate.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { runHostServerAction } from "@plugin/runtime";

export async function saveMeetingNoticeBodyAction(
  formData: FormData,
): Promise<void> {
  const input = {
    matterId: pickString(formData, "matterId"),
    documentId: pickString(formData, "documentId"),
    ...optString(formData, "purpose"),
    ...optString(formData, "dateTime"),
    ...optString(formData, "location"),
    ...optString(formData, "requiredAttendees"),
    ...optString(formData, "alternativeMeans"),
    ...optString(formData, "parentRights"),
    ...optString(formData, "parentRequestedItems"),
    ...optString(formData, "stateAssessmentNotice"),
  };
  const result = await runHostServerAction("meeting-notice.updateBody", input);
  if (result.ok) {
    revalidatePath(
      `/matters/${input.matterId}/documents/${input.documentId}`,
      "layout",
    );
    revalidatePath(
      `/matters/${input.matterId}/documents/${input.documentId}/edit`,
      "layout",
    );
  } else {
    throw new Error(result.error ?? "meeting-notice.updateBody denied");
  }
}

function pickString(formData: FormData, key: string): string {
  const v = formData.get(key);
  if (typeof v !== "string" || v.length === 0) {
    throw new Error(`saveMeetingNoticeBodyAction: ${key} missing`);
  }
  return v;
}

function optString(formData: FormData, key: string): Record<string, string> {
  const v = formData.get(key);
  if (typeof v !== "string") return {};
  return { [key]: v };
}

export async function composeMeetingNoticeAction(
  formData: FormData,
): Promise<void> {
  const input = {
    workflowId: pickString(formData, "workflowId"),
  };
  const result = await runHostServerAction<{
    readonly documentId: string;
    readonly matterId: string;
  }>("meeting-notice.create", input);
  if (!result.ok) {
    throw new Error(result.error ?? "meeting-notice.create denied");
  }
  const { documentId, matterId } = result.value;
  revalidatePath(`/matters/${matterId}`, "layout");
  // Redirect Casey straight to the composer for the new draft —
  // she clicked "Compose meeting notice"; she expects to land
  // typing, not back on the workflow page.
  redirect(`/matters/${matterId}/documents/${documentId}/edit`);
}

export async function sendMeetingNoticeAction(
  formData: FormData,
): Promise<void> {
  const input = {
    matterId: pickString(formData, "matterId"),
    documentId: pickString(formData, "documentId"),
  };
  const result = await runHostServerAction("meeting-notice.send", input);
  if (result.ok) {
    revalidatePath(
      `/matters/${input.matterId}/documents/${input.documentId}`,
      "layout",
    );
    revalidatePath(`/matters/${input.matterId}`, "layout");
  } else {
    throw new Error(result.error ?? "meeting-notice.send denied");
  }
}
