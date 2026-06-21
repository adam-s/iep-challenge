import type { ReactNode } from "react";
import type { Document } from "@plugin/document";
import {
  MessageBubble,
  Text,
  personaKindToAvatarTone,
} from "@plugin/ui";
import type { DirectoryApi } from "@plugin/plugin-directory";
import { CommentComposer } from "./components/CommentComposer.js";
import styles from "./CommentRail.module.css";
import type { MessageApi, MessageProfile } from "./types.js";

interface CommentRailViewerPersona {
  readonly id: string;
  readonly kind: string;
}

interface CommentRailProps {
  readonly documentId: string;
  readonly matterId: string;
  readonly messages: MessageApi;
  readonly directory: DirectoryApi;
  readonly viewerPersona: CommentRailViewerPersona | null;
}

export async function CommentRail(props: CommentRailProps): Promise<ReactNode> {

  

  const comments: readonly Document[] = await props.messages.getThread(
    props.documentId,
  );
  const directory = props.directory;
  const persona = props.viewerPersona;

  return (
    <section data-comment-rail data-component="comment-rail" className={styles.rail}>
      <header className={styles.header}>
        <Text role="heading" as="h3">
          Comments
          {comments.length > 0 && (
            <Text role="meta" as="span" color="var(--ui-muted)">
              {" "}
              · {String(comments.length)}
            </Text>
          )}
        </Text>
        <Text role="meta" as="span">
          Visible to everyone on the matter team.
        </Text>
      </header>

      {comments.length === 0 ? (
        <Text role="prose" as="p" color="var(--ui-muted)">
          No comments yet. Be the first.
        </Text>
      ) : (
        <ul className={styles.list}>
          {comments.map((c) => {
            const profile = c.profile as unknown as MessageProfile;
            const author = directory.getById(c.authorPartyId);
            const isViewer =
              persona !== null &&
              persona !== undefined &&
              c.authorPartyId === persona.id;
            return (
              <li key={c.id} className={styles.listItem}>
                <MessageBubble
                  authorInitials={author?.initials ?? "?"}
                  authorName={author?.displayName ?? c.authorPartyId}
                  authorTone={
                    author === undefined
                      ? "muted"
                      : personaKindToAvatarTone(author.kind)
                  }
                  authorRole={author?.role ?? ""}
                  bodyText={profile.body}
                  timestamp={c.createdAt}
                  background={isViewer ? "canvas-soft" : "surface"}
                />
              </li>
            );
          })}
        </ul>
      )}

      {persona !== null && persona !== undefined && persona.kind !== "system" && (
        <CommentComposer
          documentId={props.documentId}
          matterId={props.matterId}
        />
      )}
    </section>
  );
}
