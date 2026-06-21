// meetingNoticeComposerView — the meeting-notice composer's business logic +
// non-UI state as a pure per-request selector (component-logic-separation.md).
// Runs the meeting-notice.updateBody policy gate AND the lifecycle gate (only
// `drafted` notices are editable; once sent the body locks and amendments go
// through a new notice), and parses the §300.322(b) body into per-key string
// defaults. Returns a render-ready VM with the breadcrumb as segments.
// MeetingNoticeComposerView renders the form with no API access; the thin page
// renders the breadcrumb and maps `not-found` → notFound().

import { accessControlApiRef, identityApiRef } from "@plugin/core";
import { documentApiRef, profileBody } from "@plugin/document";
import { matterApiRef } from "@plugin/matter";
import type { BreadcrumbSegment } from "@plugin/plugin-breadcrumb";
import {
  MEETING_NOTICE_KEYS,
  type MeetingNoticeFieldKey,
} from "@plugin/plugin-meeting-notice";
import type { PageRenderContext } from "@plugin/ui";

export type MeetingNoticeComposerVM =
  | { readonly kind: "not-found" }
  | {
      readonly kind: "ready";
      readonly matterId: string;
      readonly docId: string;
      readonly docTitle: string;
      readonly trail: readonly BreadcrumbSegment[];
      readonly fieldValues: Readonly<Record<MeetingNoticeFieldKey, string>>;
    };

export async function meetingNoticeComposerView(
  ctx: PageRenderContext,
): Promise<MeetingNoticeComposerVM> {
  const matterId = ctx.params["matterId"] ?? "";
  const documentId = ctx.params["documentId"] ?? "";
  if (matterId === "" || documentId === "") return { kind: "not-found" };

  const matters = await ctx.getApi(matterApiRef);
  const matter = matters.getMatter(matterId);
  const docs = await ctx.getApi(documentApiRef);
  const doc = docs.getDocument(documentId);
  if (
    matter === undefined ||
    doc === undefined ||
    doc.matterId !== matter.id ||
    doc.type !== "meeting_notice"
  ) {
    return { kind: "not-found" };
  }

  const identity = await ctx.getApi(identityApiRef);
  const persona = await identity.getActivePersona();
  if (persona === null || persona === undefined) return { kind: "not-found" };
  const accessControl = await ctx.getApi(accessControlApiRef);
  const decision = await accessControl.canPerform(
    "meeting-notice.updateBody",
    { documentId, matterId },
    { personId: persona.id, kind: persona.kind },
  );
  if (!decision.ok) return { kind: "not-found" };
  // Lifecycle gate. Once a notice is sent / finalized, the body is locked —
  // amendments go through a NEW notice document.
  if (doc.state !== "drafted") return { kind: "not-found" };

  const body = profileBody<Record<string, unknown>>(doc);
  const fieldValues = Object.fromEntries(
    MEETING_NOTICE_KEYS.map((key) => {
      const v = body[key];
      return [key, typeof v === "string" ? v : ""];
    }),
  ) as Record<MeetingNoticeFieldKey, string>;

  const trail: BreadcrumbSegment[] = [
    { label: "Matters", href: "/" },
    { label: matter.title, href: `/matters/${matter.id}` },
    { label: "Files", href: `/matters/${matter.id}?tab=files` },
    { label: doc.title, href: `/matters/${matter.id}/documents/${doc.id}` },
    { label: "Edit" },
  ];

  return {
    kind: "ready",
    matterId: matter.id,
    docId: doc.id,
    docTitle: doc.title,
    trail,
    fieldValues,
  };
}
