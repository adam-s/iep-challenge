// pwnComposerView — the PWN composer's business logic + non-UI state as a pure
// per-request selector (component-logic-separation.md). Runs the pwn.updateBody
// policy gate AND the lifecycle gate (only `drafted` PWNs are editable; sent /
// acknowledged / objected are locked), and parses the §300.503 body. Returns a
// render-ready PwnComposerVM with the breadcrumb as segments (data, not JSX).
// PwnComposerView renders the field form with no API access; the thin page
// renders the breadcrumb and maps `not-found` → notFound().

import { accessControlApiRef, identityApiRef } from "@plugin/core";
import { documentApiRef, profileBody } from "@plugin/document";
import { matterApiRef } from "@plugin/matter";
import type { BreadcrumbSegment } from "@plugin/plugin-breadcrumb";
import type { PageRenderContext } from "@plugin/ui";

export type PwnComposerVM =
  | { readonly kind: "not-found" }
  | {
      readonly kind: "ready";
      readonly matterId: string;
      readonly docId: string;
      readonly docTitle: string;
      readonly trail: readonly BreadcrumbSegment[];
      readonly body: Readonly<Record<string, string>>;
    };

export async function pwnComposerView(
  ctx: PageRenderContext,
): Promise<PwnComposerVM> {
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
    doc.type !== "pwn"
  ) {
    return { kind: "not-found" };
  }

  const identity = await ctx.getApi(identityApiRef);
  const persona = await identity.getActivePersona();
  if (persona === null || persona === undefined) return { kind: "not-found" };
  const accessControl = await ctx.getApi(accessControlApiRef);
  const decision = await accessControl.canPerform(
    "pwn.updateBody",
    { workflowId: documentId, matterId },
    { personId: persona.id, kind: persona.kind },
  );
  if (!decision.ok) return { kind: "not-found" };
  // Lifecycle gate: sent / acknowledged / objected PWNs are locked.
  if (doc.state !== "drafted") return { kind: "not-found" };

  const body = profileBody<Record<string, string>>(doc);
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
    body,
  };
}
