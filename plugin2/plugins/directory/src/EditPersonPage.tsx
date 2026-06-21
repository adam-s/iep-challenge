import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { breadcrumbApiRef } from "@plugin/plugin-breadcrumb";
import type { PageRenderContext } from "@plugin/ui";
import { editPersonView } from "./editPersonViewModel.js";
import { EditPersonPageView } from "./EditPersonPageView.js";

// Thin page: the editPersonView selector resolves the party, the
// directory.updatePerson gate, and the seed-lock flag
// (component-logic-separation.md). The page renders the breadcrumb from the
// VM's segment data and maps `not-found` → notFound().
export async function EditPersonPage(
  ctx: PageRenderContext,
): Promise<ReactNode> {
  const vm = await editPersonView(ctx);
  if (vm.kind === "not-found") notFound();
  const breadcrumb = await ctx.getApi(breadcrumbApiRef);
  return <EditPersonPageView vm={vm} breadcrumb={breadcrumb.render(vm.trail)} />;
}
