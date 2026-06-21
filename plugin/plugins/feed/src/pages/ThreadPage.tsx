import type { ReactNode } from "react";
import { notFound } from "@plugin/runtime";
import type { PageRenderContext } from "@plugin/ui";
import { InboxPage } from "./InboxPage.js";

/**
 * `/feed/:threadId` — direct-link thread route (M5a).
 *
 * Rewrites the request as `/feed?thread=:threadId` and
 * delegates to InboxPage. The 3-pane shell is identical;
 * keeping a single render function means the right-pane
 * thread detail can never drift between the deep-link and
 * the in-list path.
 */
export async function ThreadPage(ctx: PageRenderContext): Promise<ReactNode> {
  const threadId = ctx.params["threadId"];
  if (threadId === undefined) notFound();
  const proxied: PageRenderContext = {
    params: {},
    pathname: "/feed",
    searchParams: new URLSearchParams({ thread: threadId }),
    getApi: ctx.getApi,
  };
  return InboxPage(proxied);
}
