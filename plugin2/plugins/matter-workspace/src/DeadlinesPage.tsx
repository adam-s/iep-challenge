import type { ReactNode } from "react";
import type { PageRenderContext } from "@plugin/ui";
import { deadlinesView } from "./deadlinesViewModel.js";
import { DeadlinesView } from "./DeadlinesView.js";

// Thin page: compute + bucket in the deadlinesView selector, render in
// DeadlinesView. See component-logic-separation.md.
export async function DeadlinesPage(ctx: PageRenderContext): Promise<ReactNode> {
  const vm = await deadlinesView(ctx);
  return <DeadlinesView vm={vm} />;
}
