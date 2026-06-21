import type { ReactNode } from "react";
import type { PageRenderContext } from "@plugin/ui";
import { peopleListView } from "./peopleListViewModel.js";
import { PeopleListView } from "./PeopleListView.js";

// Thin page: the peopleListView selector runs the FERPA visibility scope,
// filter/sort, relationship lines, and the add-person gate
// (component-logic-separation.md); PeopleListView renders.
export async function PeopleListPage(
  ctx: PageRenderContext,
): Promise<ReactNode> {
  const vm = await peopleListView(ctx);
  return <PeopleListView vm={vm} />;
}
