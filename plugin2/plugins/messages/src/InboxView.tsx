// InboxView — the inbox's presentation. Dumb: it takes a fully-resolved
// InboxVM from inboxView() and renders it, with no API access and no business
// logic (component-logic-separation.md). The kind→avatar-tone mapping is the
// only "logic" here, and it is presentation, so it lives in the view.
import type { ReactNode } from "react";
import {
  EmptyState,
  Eyebrow,
  FilterBar,
  MessageBubble,
  PageHeader,
  PageShell,
  Text,
  formatFilteredCount,
  personaKindToAvatarTone,
} from "@plugin/ui";
import { AttachmentChipStrip } from "./components/AttachmentChipStrip.js";
import { Composer } from "./components/Composer.js";
import { InboxLiveRefresh } from "./InboxLiveRefresh.js";
import {
  DEFAULT_THREAD_SORT,
  THREAD_SORT_OPTIONS,
  type BubbleVM,
  type DetailVM,
  type InboxVM,
  type ThreadRowVM,
} from "./inboxViewModel.js";
import styles from "./InboxPage.module.css";

export function InboxView({ vm }: { vm: InboxVM }): ReactNode {
  if (vm.kind === "no-persona") {
    return (
      <PageShell>
        <main data-component="inbox-page" className={styles.main}>
          <PageHeader eyebrow="Communications" title="Messages" />
          <div data-page-body className={styles.pageBody}>
            <Text role="prose" as="p">
              No active persona. Pick one from the persona picker (top-right)
              to see your inbox.
            </Text>
          </div>
        </main>
      </PageShell>
    );
  }

  return (
    <PageShell scrollableBody={false}>
      <InboxLiveRefresh />
      <main data-component="inbox-page" className={styles.main}>
        <PageHeader
          eyebrow="Communications"
          title="Messages"
          subtitle={formatFilteredCount({
            shown: vm.shown,
            total: vm.total,
            noun: "thread",
          })}
        />
        <div data-messages-shell className={styles.shell}>
          <aside data-thread-list className={styles.threadList}>
            <ThreadListHeader matterId={vm.matterParam} />
            <FilterBar
              searchPlaceholder="Search threads…"
              sortOptions={THREAD_SORT_OPTIONS}
              defaultSort={DEFAULT_THREAD_SORT}
            />
            {vm.rows.length === 0 ? (
              <div className={styles.threadList__empty}>
                <Text role="meta" as="p">
                  {vm.threadQuery.length > 0 ? (
                    `No threads match "${vm.threadQuery}".`
                  ) : (
                    <>
                      Your inbox is empty.{" "}
                      <a
                        href={`/messages?compose=1&matter=${vm.matterParam}`}
                        data-component="inbox-page-compose-empty"
                        className={styles.composeLink}
                      >
                        Compose →
                      </a>
                    </>
                  )}
                </Text>
              </div>
            ) : (
              <ul className={styles.threadList__items}>
                {vm.rows.map((row) => (
                  <ThreadRow key={row.rootId} row={row} />
                ))}
              </ul>
            )}
          </aside>
          <section data-thread-detail className={styles.detailPane}>
            <Detail detail={vm.detail} />
          </section>
        </div>
      </main>
    </PageShell>
  );
}

function ThreadRow({ row }: { row: ThreadRowVM }): ReactNode {
  return (
    <li>
      <a
        href={row.href}
        aria-current={row.isActive ? "page" : undefined}
        data-component="thread-row"
        className={`${styles.threadRow} ${
          row.unread ? styles["threadRow--unread"] : ""
        } ${row.isActive ? styles["threadRow--active"] : ""}`}
      >
        <div className={styles.threadRowTitle}>
          <Text role="body-row" as="span">
            {row.title}
          </Text>
        </div>
        <Text role="meta" as="span" color="var(--ui-muted)">
          {row.direction} · {row.otherName}
        </Text>
        <Text
          role="meta"
          as="span"
          color="var(--ui-subtle)"
          className={styles.threadRowPreview}
        >
          {row.preview}
        </Text>
      </a>
    </li>
  );
}

function Detail({ detail }: { detail: DetailVM }): ReactNode {
  if (detail.kind === "composer") {
    return <Composer {...detail.composer} returnTo="/messages" />;
  }
  if (detail.kind === "thread-empty") {
    return (
      <div className={styles.detailPane__placeholder}>
        <EmptyState>
          This conversation isn&rsquo;t available. It may have been moved, or
          you may not have access to it.
        </EmptyState>
      </div>
    );
  }
  if (detail.kind === "placeholder") {
    return (
      <div className={styles.detailPane__placeholder}>
        <Text role="prose" as="p" color="var(--ui-muted)">
          Select a thread on the left to read it, or compose a new message.
        </Text>
      </div>
    );
  }
  return (
    <>
      <header className={styles.threadDetailHeader}>
        <Eyebrow>Thread</Eyebrow>
        <Text role="display" as="h2">
          {detail.rootTitle}
        </Text>
        <Text role="meta" as="span">
          {String(detail.count)} message{detail.count === 1 ? "" : "s"}
        </Text>
      </header>
      <div data-component="thread-detail" className={styles.threadDetailBubbles}>
        {detail.bubbles.map((b) => (
          <Bubble key={b.id} bubble={b} />
        ))}
      </div>
      <div
        data-component="thread-detail-footer"
        className={styles.threadDetailFooter}
      >
        <ThreadActionLink href={`/messages?reply=${detail.replyToId}`}>
          Reply
        </ThreadActionLink>
        <ThreadActionLink href={`/messages?replyAll=${detail.replyToId}`}>
          Reply all
        </ThreadActionLink>
        <ThreadActionLink href={`/messages?forward=${detail.replyToId}`}>
          Forward
        </ThreadActionLink>
      </div>
    </>
  );
}

function Bubble({ bubble }: { bubble: BubbleVM }): ReactNode {
  return (
    <MessageBubble
      authorInitials={bubble.authorInitials}
      authorName={bubble.authorName}
      authorTone={
        bubble.authorKind === undefined
          ? "muted"
          : personaKindToAvatarTone(bubble.authorKind)
      }
      authorRole={bubble.authorRole}
      bodyText={bubble.bodyText}
      timestamp={bubble.timestamp}
      background={bubble.isViewer ? "canvas-soft" : "surface"}
      {...(bubble.attachments.length > 0
        ? { footer: <AttachmentChipStrip attachments={bubble.attachments} /> }
        : {})}
    />
  );
}

function ThreadListHeader({ matterId }: { matterId: string }): ReactNode {
  return (
    <div data-component="thread-list-header" className={styles.threadListHeader}>
      <Eyebrow>Inbox</Eyebrow>
      <a
        href={`/messages?compose=1&matter=${matterId}`}
        data-component="thread-list-header-compose"
        className={styles.composeLink}
      >
        + Compose
      </a>
    </div>
  );
}

function ThreadActionLink(props: {
  href: string;
  children: ReactNode;
}): ReactNode {
  return (
    <a
      href={props.href}
      data-component="thread-action-link"
      className={styles.threadActionLink}
    >
      {props.children}
    </a>
  );
}
