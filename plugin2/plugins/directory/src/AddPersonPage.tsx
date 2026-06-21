import type { ReactNode } from "react";
import { breadcrumbApiRef } from "@plugin/plugin-breadcrumb";
import type { PageRenderContext } from "@plugin/ui";
import { addPersonView } from "./addPersonViewModel.js";
import { AddPersonPageView } from "./AddPersonPageView.js";

// Thin page: the addPersonView selector runs the directory.addPerson gate and
// resolves the link-to-matter guardian candidates
// (component-logic-separation.md); AddPersonPageView renders.
export async function AddPersonPage(
  ctx: PageRenderContext,
): Promise<ReactNode> {
  const vm = await addPersonView(ctx);
  const breadcrumb = await ctx.getApi(breadcrumbApiRef);
  return <AddPersonPageView vm={vm} breadcrumb={breadcrumb.render(vm.trail)} />;
}
