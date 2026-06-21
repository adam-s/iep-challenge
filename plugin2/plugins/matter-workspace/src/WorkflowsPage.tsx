import type { ReactNode } from "react";
import type { PageRenderContext } from "@plugin/ui";
import { workflowsView } from "./workflowsViewModel.js";
import { WorkflowsView } from "./WorkflowsView.js";

// Thin page: resolve + partition in the workflowsView selector, render in
// WorkflowsView. See component-logic-separation.md.
export async function WorkflowsPage(ctx: PageRenderContext): Promise<ReactNode> {
  const vm = await workflowsView(ctx);
  return <WorkflowsView vm={vm} />;
}
