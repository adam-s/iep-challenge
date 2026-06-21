/**
 * ThreadPage — the standalone conversation page at /thread/:documentId. Reads the
 * document id from the route (the app mounts pages under react-router) and renders
 * the shared ThreadView. The same ThreadView mounts in the student Change tab in a
 * later iteration.
 */
import type { ReactNode } from "react";
import { useParams } from "react-router-dom";
import { PageLayout, PageHeader } from "@keystone/ui";
import { ThreadView } from "./ThreadView.js";

export function ThreadPage(props: { readonly mergeBox?: ReactNode }) {
  const { documentId } = useParams<{ documentId: string }>();
  return (
    <PageLayout variant="detail" header={<PageHeader eyebrow="Conversation" title="IEP discussion" />}>
      {documentId ? (
        <ThreadView documentId={documentId} mergeBox={props.mergeBox} />
      ) : (
        <p className="text-sm text-destructive">Missing document id.</p>
      )}
    </PageLayout>
  );
}
