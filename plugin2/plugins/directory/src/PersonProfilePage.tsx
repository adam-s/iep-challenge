import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { breadcrumbApiRef } from "@plugin/plugin-breadcrumb";
import type { PageRenderContext } from "@plugin/ui";
import { personProfileView } from "./personProfileViewModel.js";
import { PersonProfileView } from "./PersonProfileView.js";

// Thin page: the personProfileView selector runs the FERPA directory gate, the
// edit gate, and the viewer-scoped linked-matters list
// (component-logic-separation.md). The page renders the breadcrumb from the
// VM's segment data and maps `not-found` → notFound().
export async function PersonProfilePage(
  ctx: PageRenderContext,
): Promise<ReactNode> {
  const vm = await personProfileView(ctx);
  if (vm.kind === "not-found") notFound();
  const breadcrumb = await ctx.getApi(breadcrumbApiRef);
  return <PersonProfileView vm={vm} breadcrumb={breadcrumb.render(vm.trail)} />;
}
