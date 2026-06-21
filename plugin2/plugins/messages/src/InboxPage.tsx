import type { ReactNode } from "react";
import type { PageRenderContext } from "@plugin/ui";
import { inboxView } from "./inboxViewModel.js";
import { InboxView } from "./InboxView.js";

// Thin page: resolve the view model (business logic + non-UI state in the
// inboxView selector), then render it (presentation in InboxView). See
// component-logic-separation.md.
export async function InboxPage(ctx: PageRenderContext): Promise<ReactNode> {
  const vm = await inboxView(ctx);
  return <InboxView vm={vm} />;
}
