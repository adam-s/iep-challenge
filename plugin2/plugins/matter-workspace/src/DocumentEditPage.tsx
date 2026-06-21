// Document edit dispatcher — /matters/:matterId/documents/:documentId/edit
//
// Routes by doc.type to the appropriate composer page. Each
// downstream composer does its own policy + lifecycle gating; the
// dispatcher only loads the doc to read its type.

import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { documentApiRef } from "@plugin/document";
import { type PageRenderContext } from "@plugin/ui";
import { IepComposerPage } from "./IepComposerPage.js";
import { MeetingNoticeComposerPage } from "./MeetingNoticeComposerPage.js";
import { PwnComposerPage } from "./PwnComposerPage.js";

export async function DocumentEditPage(
  ctx: PageRenderContext,
): Promise<ReactNode> {
  const documentId = ctx.params["documentId"] ?? "";
  if (documentId === "") notFound();
  const docs = await ctx.getApi(documentApiRef);
  const doc = docs.getDocument(documentId);
  if (doc === undefined) notFound();

  switch (doc.type) {
    case "iep":
      return IepComposerPage(ctx);
    case "meeting_notice":
      return MeetingNoticeComposerPage(ctx);
    case "pwn":
      return PwnComposerPage(ctx);
    default:
      notFound();
  }
}
