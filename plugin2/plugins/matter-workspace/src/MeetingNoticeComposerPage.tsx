import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { breadcrumbApiRef } from "@plugin/plugin-breadcrumb";
import type { PageRenderContext } from "@plugin/ui";
import { meetingNoticeComposerView } from "./meetingNoticeComposerViewModel.js";
import { MeetingNoticeComposerView } from "./MeetingNoticeComposerView.js";

// Thin page: the meetingNoticeComposerView selector runs the
// meeting-notice.updateBody policy + the drafted-only lifecycle gate and parses
// the §300.322(b) body (component-logic-separation.md). The page renders the
// breadcrumb from the VM's segment data and maps `not-found` → notFound().
// Dispatched from DocumentEditPage when doc.type === "meeting_notice".
export async function MeetingNoticeComposerPage(
  ctx: PageRenderContext,
): Promise<ReactNode> {
  const vm = await meetingNoticeComposerView(ctx);
  if (vm.kind === "not-found") notFound();
  const breadcrumb = await ctx.getApi(breadcrumbApiRef);
  return (
    <MeetingNoticeComposerView vm={vm} breadcrumb={breadcrumb.render(vm.trail)} />
  );
}
