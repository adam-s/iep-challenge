// iepComposerView — the IEP composer's business logic + non-UI state as a pure
// per-request selector (component-logic-separation.md). Runs BOTH gates the
// surface depends on — the iep.updateSections policy (who can edit) AND the IEP
// lifecycle (isIepEditable: the IEP must be in a draft ARD state) — and parses
// the §300.320 profile via iepApi so matter-workspace never re-derives the
// field shape. Returns a render-ready IepComposerVM with the breadcrumb as
// segments (data, not JSX). IepComposerView renders the form from the profile
// with no API access; the thin page renders the breadcrumb and maps
// `not-found` → notFound().

import { accessControlApiRef, identityApiRef } from "@plugin/core";
import { documentApiRef } from "@plugin/document";
import { matterApiRef } from "@plugin/matter";
import type { BreadcrumbSegment } from "@plugin/plugin-breadcrumb";
import { iepApiRef, isIepEditable, type IepProfile } from "@plugin/plugin-iep";
import type { PageRenderContext } from "@plugin/ui";
import { workflowApiRef } from "@plugin/workflow";

export type IepComposerVM =
  | { readonly kind: "not-found" }
  | {
      readonly kind: "ready";
      readonly matterId: string;
      readonly docId: string;
      readonly docTitle: string;
      readonly trail: readonly BreadcrumbSegment[];
      readonly profile: IepProfile;
    };

export async function iepComposerView(
  ctx: PageRenderContext,
): Promise<IepComposerVM> {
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
    doc.type !== "iep"
  ) {
    return { kind: "not-found" };
  }

  const identity = await ctx.getApi(identityApiRef);
  const persona = await identity.getActivePersona();
  if (persona === null || persona === undefined) return { kind: "not-found" };
  const accessControl = await ctx.getApi(accessControlApiRef);
  const decision = await accessControl.canPerform(
    "iep.updateSections",
    { documentId, matterId },
    { personId: persona.id, kind: persona.kind },
  );
  if (!decision.ok) return { kind: "not-found" };

  // Lifecycle gate: even if the viewer can edit by policy, the IEP must be in a
  // draft ARD state. The server-action handler also enforces this — the
  // page-level check spares the user from filling out a form whose save throws.
  const workflows = await ctx.getApi(workflowApiRef);
  if (!isIepEditable(workflows, matter.id)) return { kind: "not-found" };

  const iepApi = await ctx.getApi(iepApiRef);
  const profile = iepApi.parseProfile(doc);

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
    profile,
  };
}
