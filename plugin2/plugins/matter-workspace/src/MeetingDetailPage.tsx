import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { breadcrumbApiRef } from "@plugin/plugin-breadcrumb";
import type { PageRenderContext } from "@plugin/ui";
import { meetingDetailView } from "./meetingDetailViewModel.js";
import { MeetingDetailView } from "./MeetingDetailView.js";

// Thin page: the meetingDetailView selector runs the matter.read gate and
// resolves the meeting + IEP + attendee names (component-logic-separation.md).
// The page renders the breadcrumb from the VM's segment data and maps
// `not-found` → notFound().
//
// Per CLAUDE.md MANDATORY: when the convene/recess/adjourn binders land, they
// belong on THIS surface — it renders the body of what's being bound (the
// meeting's actual state).
export async function MeetingDetailPage(
  ctx: PageRenderContext,
): Promise<ReactNode> {
  const vm = await meetingDetailView(ctx);
  if (vm.kind === "not-found") notFound();
  const breadcrumb = await ctx.getApi(breadcrumbApiRef);
  return <MeetingDetailView vm={vm} breadcrumb={breadcrumb.render(vm.trail)} />;
}
