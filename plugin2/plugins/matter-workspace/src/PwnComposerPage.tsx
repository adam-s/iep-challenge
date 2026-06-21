import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { breadcrumbApiRef } from "@plugin/plugin-breadcrumb";
import type { PageRenderContext } from "@plugin/ui";
import { pwnComposerView } from "./pwnComposerViewModel.js";
import { PwnComposerView } from "./PwnComposerView.js";

// Thin page: the pwnComposerView selector runs the pwn.updateBody policy + the
// drafted-only lifecycle gate and parses the §300.503 body
// (component-logic-separation.md). The page renders the breadcrumb from the
// VM's segment data and maps `not-found` → notFound().
export async function PwnComposerPage(
  ctx: PageRenderContext,
): Promise<ReactNode> {
  const vm = await pwnComposerView(ctx);
  if (vm.kind === "not-found") notFound();
  const breadcrumb = await ctx.getApi(breadcrumbApiRef);
  return <PwnComposerView vm={vm} breadcrumb={breadcrumb.render(vm.trail)} />;
}
