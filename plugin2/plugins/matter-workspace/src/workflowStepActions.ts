"use server";

// Generic one-click workflow-step runner for the WorkflowActionBar.
// The bar in WorkflowDetailPage renders one <form action={...}> per
// visible StepSpec action; the form carries qualifiedName + workflowId
// as hidden inputs. Any plugin action whose input is { workflowId }
// satisfies this path. Multi-arg flows (route to a specific ARD,
// attach a report) keep their own composer surfaces.

import { revalidatePath } from "next/cache";
import { runHostServerAction } from "@plugin/runtime";

export async function runWorkflowStepAction(
  formData: FormData,
): Promise<void> {
  const qualifiedName = formData.get("qualifiedName");
  const workflowId = formData.get("workflowId");
  const returnTo = formData.get("returnTo");
  if (typeof qualifiedName !== "string" || qualifiedName.length === 0) {
    throw new Error("runWorkflowStepAction: qualifiedName missing");
  }
  if (typeof workflowId !== "string" || workflowId.length === 0) {
    throw new Error("runWorkflowStepAction: workflowId missing");
  }
  await runHostServerAction(qualifiedName, { workflowId });
  revalidatePath(
    typeof returnTo === "string" && returnTo.length > 0 ? returnTo : "/",
    "layout",
  );
}
