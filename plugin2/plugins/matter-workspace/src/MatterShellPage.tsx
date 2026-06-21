import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { breadcrumbApiRef } from "@plugin/plugin-breadcrumb";
import type { PageRenderContext } from "@plugin/ui";
import { matterShellView } from "./matterShellViewModel.js";
import { MatterShellView } from "./MatterShellView.js";

// Thin page: resolve the matter, run the matter.read + document.read gates,
// pick the tab/body, and derive the right rail in the matterShellView
// selector; render in MatterShellView. The breadcrumb is rendered here
// (through breadcrumbApiRef) from the VM's segment data, and a `not-found`
// VM maps to Next's notFound(). See component-logic-separation.md.
export async function MatterShellPage(
  ctx: PageRenderContext,
): Promise<ReactNode> {
  const vm = await matterShellView(ctx);
  if (vm.kind === "not-found") notFound();
  const breadcrumb = await ctx.getApi(breadcrumbApiRef);
  return <MatterShellView vm={vm} breadcrumb={breadcrumb.render(vm.trail)} />;
}
