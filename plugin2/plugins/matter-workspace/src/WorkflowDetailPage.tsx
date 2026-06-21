import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { breadcrumbApiRef } from "@plugin/plugin-breadcrumb";
import type { PageRenderContext } from "@plugin/ui";
import { workflowDetailView } from "./workflowDetailViewModel.js";
import { WorkflowDetailView } from "./WorkflowDetailView.js";

// Thin page: the workflowDetailView selector resolves the workflow, the
// matter.read gate, and every state-machine-gated affordance the rights
// engine allows (component-logic-separation.md). The page renders the
// breadcrumb from the VM's segment data and maps `not-found` → notFound().
export async function WorkflowDetailPage(
  ctx: PageRenderContext,
): Promise<ReactNode> {
  const vm = await workflowDetailView(ctx);
  if (vm.kind === "not-found") notFound();
  const breadcrumb = await ctx.getApi(breadcrumbApiRef);
  return (
    <WorkflowDetailView vm={vm} breadcrumb={breadcrumb.render(vm.trail)} />
  );
}
