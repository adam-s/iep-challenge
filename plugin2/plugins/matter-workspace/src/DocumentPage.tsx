import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { breadcrumbApiRef } from "@plugin/plugin-breadcrumb";
import { documentApiRef } from "@plugin/document";
import { directoryApiRef } from "@plugin/plugin-directory";
import { iepApiRef } from "@plugin/plugin-iep";
import { CommentRail, messageApiRef } from "@plugin/plugin-messages";
import type { PageRenderContext } from "@plugin/ui";
import { documentView } from "./documentViewModel.js";
import { DocumentView } from "./DocumentView.js";
import { IepSignaturePanel } from "./IepSignaturePanel.js";

// Thin page: the documentView selector resolves the read gate + every policy
// decision the surface depends on (component-logic-separation.md). The page is
// the composition boundary — it resolves the capability handles the leaf
// server components need (renderer, message + directory + iep APIs), renders
// the four API-dependent leaves from the VM's data, and hands them to the
// dumb DocumentView. A `not-found` VM maps to Next's notFound().
export async function DocumentPage(
  ctx: PageRenderContext,
): Promise<ReactNode> {
  const vm = await documentView(ctx);
  if (vm.kind === "not-found") notFound();

  const breadcrumbApi = await ctx.getApi(breadcrumbApiRef);
  const breadcrumb = breadcrumbApi.render([
    { label: "Matters", href: "/" },
    { label: vm.matterTitle, href: `/matters/${vm.matterId}` },
    { label: "Files", href: `/matters/${vm.matterId}?tab=files` },
    { label: vm.docTitle },
  ]);

  const docs = await ctx.getApi(documentApiRef);
  const renderer = docs.getRenderer(vm.docType);
  const body =
    renderer !== undefined
      ? renderer.renderBody(vm.documentForRender, {
          ...(vm.personaKind !== null ? { personaKind: vm.personaKind } : {}),
        })
      : undefined;

  const directory = await ctx.getApi(directoryApiRef);

  const signaturePanel = vm.showSignaturePanel ? (
    <IepSignaturePanel
      documentId={vm.docId}
      matterId={vm.matterId}
      signatures={vm.iepSignatures}
      viewer={vm.viewer}
      directory={directory}
      iepApi={await ctx.getApi(iepApiRef)}
      signDecisions={vm.iepSignDecisions}
      lifecycleAllowsSign={vm.iepSignableNow}
    />
  ) : null;

  const commentRail = vm.showCommentRail ? (
    <CommentRail
      documentId={vm.docId}
      matterId={vm.matterId}
      messages={await ctx.getApi(messageApiRef)}
      directory={directory}
      viewerPersona={{ id: vm.viewer.personId, kind: vm.viewer.kind }}
    />
  ) : null;

  return (
    <DocumentView
      vm={vm}
      breadcrumb={breadcrumb}
      body={body}
      signaturePanel={signaturePanel}
      commentRail={commentRail}
    />
  );
}
