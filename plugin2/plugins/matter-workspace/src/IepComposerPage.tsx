import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { breadcrumbApiRef } from "@plugin/plugin-breadcrumb";
import type { PageRenderContext } from "@plugin/ui";
import { iepComposerView } from "./iepComposerViewModel.js";
import { IepComposerView } from "./IepComposerView.js";

// Thin page: the iepComposerView selector runs the iep.updateSections policy +
// the IEP-editable lifecycle gate and parses the §300.320 profile
// (component-logic-separation.md). The page renders the breadcrumb from the
// VM's segment data and maps `not-found` → notFound().
export async function IepComposerPage(
  ctx: PageRenderContext,
): Promise<ReactNode> {
  const vm = await iepComposerView(ctx);
  if (vm.kind === "not-found") notFound();
  const breadcrumb = await ctx.getApi(breadcrumbApiRef);
  return <IepComposerView vm={vm} breadcrumb={breadcrumb.render(vm.trail)} />;
}
