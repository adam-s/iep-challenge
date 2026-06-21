import type { ReactNode } from "react";
import type { PageRenderContext } from "@plugin/ui";
import { matterListView } from "./matterListViewModel.js";
import { MatterListView } from "./MatterListView.js";

// Thin page: resolve + sort + derive the triage/KPI blocks in the
// matterListView selector, render in MatterListView. See
// component-logic-separation.md.
export async function MatterListPage(ctx: PageRenderContext): Promise<ReactNode> {
  const vm = await matterListView(ctx);
  return <MatterListView vm={vm} />;
}
