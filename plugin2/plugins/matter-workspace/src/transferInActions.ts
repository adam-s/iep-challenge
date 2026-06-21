"use server";

// Two composer-style action wrappers that don't fit the generic
// runWorkflowStepAction shape (which only passes { workflowId }):
//
//   adoptTransferInAction       — dispatches iep-meeting.adoptAsTransferred.
//                                 priorDistrict is passed as a hidden input
//                                 from the render-time WorkflowDetailPage,
//                                 NOT looked up inside the action handler:
//                                 Next.js form actions don't sit inside the
//                                 host's runWithServerApi scope, so plugin
//                                 ApiRef lookups (matterApiRef) throw.
//                                 Reading at render time is the working
//                                 seam — the page is a server component
//                                 already wrapped in scope.
//
//   routeAmendmentToMeetingAction — creates a fresh ARD workflow on the
//                                 matter, then fires amendment.routeToMeeting
//                                 pointing the amendment at it. Pure
//                                 runHostServerAction dispatch — no
//                                 ApiRef lookup needed.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { runHostServerAction } from "@plugin/runtime";

function pickString(formData: FormData, key: string): string {
  const v = formData.get(key);
  if (typeof v !== "string" || v.length === 0) {
    throw new Error(`transferInActions: ${key} missing`);
  }
  return v;
}

export async function adoptTransferInAction(
  formData: FormData,
): Promise<void> {
  const workflowId = pickString(formData, "workflowId");
  const matterId = pickString(formData, "matterId");
  const priorDistrict = pickString(formData, "priorDistrict");

  const result = await runHostServerAction(
    "iep-meeting.adoptAsTransferred",
    { workflowId, priorDistrict },
  );
  if (!result.ok) {
    throw new Error(result.error ?? "iep-meeting.adoptAsTransferred denied");
  }
  revalidatePath(`/matters/${matterId}/workflows/${workflowId}`, "layout");
  revalidatePath(`/matters/${matterId}`, "layout");
  revalidatePath("/", "layout");
}

export async function routeAmendmentToMeetingAction(
  formData: FormData,
): Promise<void> {
  const workflowId = pickString(formData, "workflowId");
  const matterId = pickString(formData, "matterId");

  // Generate a deterministic-but-unique id for the new ARD workflow.
  const newArdId = `wf-ard-${matterId.replace(/^matter-/, "")}-${Date.now().toString(36)}`;

  // Step 1 — create the ARD workflow. requiredRoles=[parent, lea_representative,
  // sped_teacher, gen_ed_teacher] is the §300.321(a) federal-floor team. Districts
  // can extend via state plugins; this is the baseline.
  const create = await runHostServerAction<{ readonly workflowId: string }>(
    "iep-meeting.createArd",
    {
      workflowId: newArdId,
      matterId,
      requiredRoles: [
        "parent",
        "lea_representative",
        "special_ed_teacher",
        "gen_ed_teacher",
      ],
    },
  );
  if (!create.ok) {
    throw new Error(create.error ?? "iep-meeting.createArd denied");
  }

  // Step 2 — point the amendment at the new ARD.
  const route = await runHostServerAction(
    "amendment.routeToMeeting",
    {
      workflowId,
      routedToArdWorkflowId: create.value.workflowId,
    },
  );
  if (!route.ok) {
    throw new Error(route.error ?? "amendment.routeToMeeting denied");
  }

  revalidatePath(`/matters/${matterId}/workflows/${workflowId}`, "layout");
  revalidatePath(`/matters/${matterId}/workflows/${newArdId}`, "layout");
  revalidatePath(`/matters/${matterId}`, "layout");
  revalidatePath("/", "layout");

  // Land Casey on the new ARD — that's where the next-action work continues.
  redirect(`/matters/${matterId}/workflows/${newArdId}`);
}
