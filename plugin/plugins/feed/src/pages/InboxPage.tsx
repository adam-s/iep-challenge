import type { ReactNode } from "react";
import { identityApiRef } from "@plugin/core";
import {
  ActivityCard,
  EmptyState,
  Link,
  type ActivityCardTone,
  type PageRenderContext,
} from "@plugin/ui";
import { directoryApiRef } from "@plugin/plugin-directory/apiRefs";
import {
  feedApiRef,
  studentsScopeApiRef,
  type FeedPost,
} from "../apiRefs.js";
import { Composer } from "../components/Composer.js";
import { SearchBar } from "../components/SearchBar.js";
import { ThreadActions } from "../components/ThreadActions.js";

/**
 * `/feed` — the unified messaging surface (M5a).
 *
 * Three panes:
 *   - LEFT  : folder rail. Inbox / Broadcasts / per-student
 *             folders. Each folder is a link with `?folder=`.
 *   - CENTER: thread list. One row per root post in the
 *             current folder. Subject preview + last activity
 *             + reply count.
 *   - RIGHT : thread detail. Root post + replies as ActivityCard
 *             stack, with a reply composer at the bottom. When
 *             no thread is selected, the right pane shows a
 *             "pick a thread" empty state.
 *
 * Three reading patterns from the same `listPosts` query:
 *   - Inbox folder         → posts in viewer's scope, rootPostsOnly
 *   - Broadcasts folder    → kind starting with "broadcast"
 *   - Per-student folder   → studentId == picked
 *
 * The Composer for a NEW thread sits in the right pane when
 * the URL carries `?compose=1`; the "New message" link in the
 * folder rail sets that flag. Compose mode requires a
 * studentId picker; reply mode inherits the parent's student.
 */
export async function InboxPage(ctx: PageRenderContext): Promise<ReactNode> {
  const identity = await ctx.getApi(identityApiRef);
  const persona = await identity.getActivePersona();
  if (persona === null || persona === undefined) {
    return (
      <EmptyState
        title="Sign in to read your feed"
        description="Pick a persona from the dev-mode picker to read messages addressed to you."
        action={<Link href="/admin/persona">Switch persona →</Link>}
      />
    );
  }

  const feed = await ctx.getApi(feedApiRef);
  const directory = await ctx.getApi(directoryApiRef);
  const meetings = await ctx.getApi(studentsScopeApiRef);

  const allPeople = directory.list();
  const peopleIndex = new Map(allPeople.map((p) => [p.id, p.displayName]));
  const peopleKindIndex = new Map(
    allPeople.map((p) => [p.id, p.kind as string]),
  );
  const studentIndex = new Map(
    meetings.listStudents().map((s) => [s.id, `${s.firstName} ${s.lastName}`]),
  );

  const scopeStudentIds = meetings.listAccessibleStudentIds(
    persona.id,
    persona.kind,
  );

  const folder = ctx.searchParams.get("folder") ?? "inbox";
  const studentParam = ctx.searchParams.get("student");
  const threadId = ctx.searchParams.get("thread");
  const compose = ctx.searchParams.get("compose") === "1";
  const searchQuery = ctx.searchParams.get("q") ?? "";

  // Resolve which posts to show in the thread list.
  const listFilter: {
    readonly studentIds?: readonly string[];
    readonly studentId?: string;
    readonly kinds?: readonly string[];
    readonly recipientPersonId?: string;
    readonly includeSnoozed?: boolean;
    readonly includeArchived?: boolean;
  } = (() => {
    if (folder === "broadcasts") {
      return { kinds: ["broadcast.audience"] };
    }
    if (folder === "student" && studentParam !== null) {
      return { studentId: studentParam };
    }
    if (folder === "snoozed") {
      return persona.kind === "administrator" || persona.kind === "auditor"
        ? { includeSnoozed: true }
        : { studentIds: scopeStudentIds, includeSnoozed: true };
    }
    if (folder === "archived") {
      return persona.kind === "administrator" || persona.kind === "auditor"
        ? { includeArchived: true }
        : { studentIds: scopeStudentIds, includeArchived: true };
    }
    // Default Inbox: posts in viewer-scope students.
    if (persona.kind === "administrator" || persona.kind === "auditor") {
      return {};
    }
    return { studentIds: scopeStudentIds };
  })();

  const allMatching = feed.listPosts({
    personaId: persona.id,
    personaKind: persona.kind,
    ...listFilter,
    ...(searchQuery.length > 0 ? { search: searchQuery } : {}),
    rootPostsOnly: true,
    limit: 200,
  });

  const drafts = feed.listDraftsForPersona(persona.id);
  const draftsCount = drafts.length;
  // The "Pinned" folder is just a filter on the same set.
  // The "Snoozed" / "Archived" folders are the only ones
  // that flip the listPosts include* flags.
  const rootPosts =
    folder === "pinned"
      ? allMatching.filter((p) => p.pinnedAt !== undefined)
      : folder === "snoozed"
        ? allMatching.filter((p) => p.snoozedUntilAt !== undefined)
        : folder === "archived"
          ? allMatching.filter((p) => p.archivedAt !== undefined)
          : allMatching;

  const selectedThread = threadId !== null ? feed.getThread(threadId) : [];

  // Folder counts (rough; computed via secondary listPosts calls).
  const personaScopeFilter =
    persona.kind === "administrator" || persona.kind === "auditor"
      ? {}
      : { studentIds: scopeStudentIds };
  const inboxCount = feed.listPosts({
    personaId: persona.id,
    personaKind: persona.kind,
    ...personaScopeFilter,
    rootPostsOnly: true,
    limit: 500,
  }).length;
  const broadcastsCount = feed.listPosts({
    personaId: persona.id,
    personaKind: persona.kind,
    kinds: ["broadcast.audience"],
    rootPostsOnly: true,
    limit: 500,
  }).length;
  const pinnedCount = feed
    .listPosts({
      personaId: persona.id,
      personaKind: persona.kind,
      ...personaScopeFilter,
      rootPostsOnly: true,
      limit: 500,
    })
    .filter((p) => p.pinnedAt !== undefined).length;
  const snoozedCount = feed
    .listPosts({
      personaId: persona.id,
      personaKind: persona.kind,
      ...personaScopeFilter,
      rootPostsOnly: true,
      includeSnoozed: true,
      limit: 500,
    })
    .filter((p) => p.snoozedUntilAt !== undefined).length;
  const archivedCount = feed
    .listPosts({
      personaId: persona.id,
      personaKind: persona.kind,
      ...personaScopeFilter,
      rootPostsOnly: true,
      includeArchived: true,
      limit: 500,
    })
    .filter((p) => p.archivedAt !== undefined).length;

  const currentFolderQs = folderQs(folder, studentParam);
  const basePathForSearch = `/feed${currentFolderQs}`;

  return (
    <div className="flex flex-col h-full">
      <div
        className="border-b px-4 py-2 flex items-center gap-3"
        style={{ borderColor: "var(--ui-hairline)" }}
      >
        <div className="flex-1 max-w-2xl">
          <SearchBar
            initialQuery={searchQuery}
            basePath={basePathForSearch}
          />
        </div>
        {searchQuery.length > 0 && (
          <span
            style={{
              color: "var(--ui-muted)",
              fontSize: "var(--ui-text-meta)",
            }}
          >
            {String(rootPosts.length)} match
            {rootPosts.length === 1 ? "" : "es"} for &ldquo;{searchQuery}&rdquo;
          </span>
        )}
      </div>
      <main
        className="grid flex-1 min-h-0 gap-0"
        style={{ gridTemplateColumns: "220px 360px 1fr" }}
      >
        <FolderRail
          activeFolder={folder}
          activeStudent={studentParam}
          scopeStudentIds={scopeStudentIds}
          studentIndex={studentIndex}
          inboxCount={inboxCount}
          broadcastsCount={broadcastsCount}
          pinnedCount={pinnedCount}
          snoozedCount={snoozedCount}
          archivedCount={archivedCount}
          draftsCount={draftsCount}
        />
        <ThreadList
          posts={rootPosts}
          feed={feed}
          selectedThreadId={threadId}
          peopleIndex={peopleIndex}
          studentIndex={studentIndex}
          currentFolderQs={currentFolderQs}
        />
        <ThreadDetail
          compose={compose}
          thread={selectedThread}
          selectedThreadId={threadId}
          peopleIndex={peopleIndex}
          peopleKindIndex={peopleKindIndex}
          studentIndex={studentIndex}
          scopeStudentIds={scopeStudentIds}
          careTeamOptions={allPeople.map((p) => ({
            id: p.id,
            displayName: p.displayName,
            kind: p.kind as string,
          }))}
          replyMode={
            ctx.searchParams.get("replyMode") === "reply-all"
              ? "reply-all"
              : ctx.searchParams.get("replyMode") === "forward"
                ? "forward"
                : "reply"
          }
          currentFolderQs={currentFolderQs}
        />
      </main>
    </div>
  );
}

function folderQs(folder: string, student: string | null): string {
  if (folder === "student" && student !== null) {
    return `?folder=student&student=${encodeURIComponent(student)}`;
  }
  return `?folder=${encodeURIComponent(folder)}`;
}

/* ── Folder rail ──────────────────────────────────────────── */

function FolderRail(props: {
  activeFolder: string;
  activeStudent: string | null;
  scopeStudentIds: readonly string[];
  studentIndex: Map<string, string>;
  inboxCount: number;
  broadcastsCount: number;
  pinnedCount: number;
  snoozedCount: number;
  archivedCount: number;
  draftsCount: number;
}): ReactNode {
  const items: ReadonlyArray<{
    href: string;
    label: string;
    count?: number;
    active: boolean;
  }> = [
    {
      href: "/feed?folder=inbox",
      label: "Inbox",
      count: props.inboxCount,
      active: props.activeFolder === "inbox",
    },
    {
      href: "/feed?folder=broadcasts",
      label: "Broadcasts",
      count: props.broadcastsCount,
      active: props.activeFolder === "broadcasts",
    },
    {
      href: "/feed?folder=pinned",
      label: "Pinned",
      count: props.pinnedCount,
      active: props.activeFolder === "pinned",
    },
    {
      href: "/feed?folder=snoozed",
      label: "Snoozed",
      count: props.snoozedCount,
      active: props.activeFolder === "snoozed",
    },
    {
      href: "/feed?folder=archived",
      label: "Archived",
      count: props.archivedCount,
      active: props.activeFolder === "archived",
    },
    {
      href: "/feed?folder=drafts",
      label: "Drafts",
      count: props.draftsCount,
      active: props.activeFolder === "drafts",
    },
  ];
  // Per-student folders, capped at 10 to avoid a long rail.
  const studentFolders = props.scopeStudentIds.slice(0, 10).map((id) => ({
    href: `/feed?folder=student&student=${encodeURIComponent(id)}`,
    label: props.studentIndex.get(id) ?? id,
    active:
      props.activeFolder === "student" && props.activeStudent === id,
  }));

  return (
    <aside
      data-feed-rail
      className="flex flex-col gap-4 border-r p-4"
      style={{
        borderColor: "var(--ui-hairline)",
        background: "var(--ui-canvas-soft)",
      }}
    >
      <div>
        <Link
          href="/feed?folder=inbox&compose=1"
          className="inline-flex items-center justify-center rounded-md border px-3 py-1.5 text-meta font-semibold"
          style={{
            background: "var(--ui-accent-strong)",
            borderColor: "var(--ui-accent-strong)",
            color: "white",
          }}
        >
          + New message
        </Link>
      </div>

      <nav className="flex flex-col gap-0.5">
        <RailHeader label="Folders" />
        {items.map((it) => (
          <RailLink
            key={it.href}
            href={it.href}
            label={it.label}
            {...(it.count !== undefined ? { count: it.count } : {})}
            active={it.active}
          />
        ))}
      </nav>

      {studentFolders.length > 0 && (
        <nav className="flex flex-col gap-0.5">
          <RailHeader label={`Students · ${String(studentFolders.length)}`} />
          {studentFolders.map((it) => (
            <RailLink
              key={it.href}
              href={it.href}
              label={it.label}
              active={it.active}
            />
          ))}
        </nav>
      )}
    </aside>
  );
}

function RailHeader(props: { label: string }): ReactNode {
  return (
    <h2
      className="uppercase tracking-eyebrow font-semibold pb-1"
      style={{
        color: "var(--ui-muted)",
        fontSize: "var(--ui-text-label)",
      }}
    >
      {props.label}
    </h2>
  );
}

function RailLink(props: {
  href: string;
  label: string;
  count?: number;
  active: boolean;
}): ReactNode {
  return (
    <Link
      href={props.href}
      className="flex items-center justify-between rounded-md px-2 py-1.5"
      style={{
        background: props.active ? "var(--ui-canvas-soft-2)" : "transparent",
        color: "var(--ui-ink)",
        fontSize: "var(--ui-text-meta)",
        fontWeight: props.active ? 600 : 400,
      }}
    >
      <span className="truncate">{props.label}</span>
      {props.count !== undefined && (
        <span
          style={{
            color: "var(--ui-muted)",
            fontSize: "var(--ui-text-label)",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {String(props.count)}
        </span>
      )}
    </Link>
  );
}

/* ── Thread list (center pane) ───────────────────────────── */

function ThreadList(props: {
  posts: readonly FeedPost[];
  feed: {
    getThread(rootPostId: string): readonly FeedPost[];
  };
  selectedThreadId: string | null;
  peopleIndex: Map<string, string>;
  studentIndex: Map<string, string>;
  currentFolderQs: string;
}): ReactNode {
  if (props.posts.length === 0) {
    return (
      <section
        className="flex flex-col border-r p-6"
        style={{ borderColor: "var(--ui-hairline)" }}
      >
        <EmptyState
          title="No messages in this folder"
          description="Nothing here yet. New messages and system events on your students will land in Inbox."
        />
      </section>
    );
  }
  return (
    <ol
      data-feed-thread-list
      className="flex flex-col border-r overflow-y-auto"
      style={{ borderColor: "var(--ui-hairline)" }}
    >
      {props.posts.map((p) => {
        const thread = props.feed.getThread(p.id);
        const replies = thread.length - 1;
        const last = thread[thread.length - 1] ?? p;
        const lastAuthor =
          last.authorPersonId !== null
            ? (props.peopleIndex.get(last.authorPersonId) ??
              last.authorPersonId)
            : (last.authorLabel ?? "System");
        const studentLabel = props.studentIndex.get(p.studentId) ?? p.studentId;
        const isActive = props.selectedThreadId === p.id;
        return (
          <li key={p.id}>
            <Link
              href={`/feed${props.currentFolderQs}&thread=${encodeURIComponent(p.id)}`}
              className="flex flex-col gap-1 border-b px-4 py-3"
              style={{
                borderColor: "var(--ui-hairline-soft)",
                background: isActive
                  ? "var(--ui-canvas-soft-2)"
                  : "var(--ui-surface)",
              }}
            >
              <div className="flex items-baseline justify-between gap-2">
                <span
                  className="truncate font-semibold flex items-center gap-1.5"
                  style={{
                    color: "var(--ui-ink)",
                    fontSize: "var(--ui-text-body)",
                  }}
                >
                  {p.pinnedAt !== undefined && (
                    <span
                      aria-label="Pinned"
                      title="Pinned"
                      style={{ color: "var(--ui-accent-strong)" }}
                    >
                      ●
                    </span>
                  )}
                  {p.snoozedUntilAt !== undefined && (
                    <span
                      aria-label="Snoozed"
                      title="Snoozed"
                      style={{ color: "var(--ui-muted)" }}
                    >
                      ◐
                    </span>
                  )}
                  {p.archivedAt !== undefined && (
                    <span
                      aria-label="Archived"
                      title="Archived"
                      style={{ color: "var(--ui-muted)" }}
                    >
                      ◇
                    </span>
                  )}
                  <span className="truncate">
                    {p.summary ?? oneLineFromBody(p.body)}
                  </span>
                </span>
                <span
                  className="shrink-0"
                  style={{
                    color: "var(--ui-muted)",
                    fontSize: "var(--ui-text-label)",
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {formatRelative(last.publishedAt)}
                </span>
              </div>
              <div
                className="truncate"
                style={{
                  color: "var(--ui-muted)",
                  fontSize: "var(--ui-text-meta)",
                }}
              >
                About {studentLabel} · {lastAuthor}
                {replies > 0 ? ` · ${String(replies)} repl${replies === 1 ? "y" : "ies"}` : ""}
              </div>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

/* ── Thread detail (right pane) ──────────────────────────── */

function ThreadDetail(props: {
  compose: boolean;
  thread: readonly FeedPost[];
  selectedThreadId: string | null;
  peopleIndex: Map<string, string>;
  peopleKindIndex: Map<string, string>;
  studentIndex: Map<string, string>;
  scopeStudentIds: readonly string[];
  careTeamOptions: ReadonlyArray<{
    id: string;
    displayName: string;
    kind: string;
  }>;
  replyMode: "reply" | "reply-all" | "forward";
  currentFolderQs: string;
}): ReactNode {
  if (props.compose) {
    return (
      <section
        data-feed-thread-detail="compose"
        className="flex flex-col"
        style={{ background: "var(--ui-surface)" }}
      >
        <header
          className="border-b px-6 py-4"
          style={{ borderColor: "var(--ui-hairline)" }}
        >
          <h2
            className="font-semibold"
            style={{
              color: "var(--ui-ink)",
              fontSize: "var(--ui-text-title)",
            }}
          >
            New message
          </h2>
          <p
            className="mt-1"
            style={{
              color: "var(--ui-muted)",
              fontSize: "var(--ui-text-meta)",
            }}
          >
            Pick which student this message is about. Recipients on the
            student record will see it in their feed.
          </p>
        </header>
        <div className="flex-1" />
        <Composer
          mode="compose"
          studentOptions={props.scopeStudentIds.map((id) => ({
            id,
            displayName: props.studentIndex.get(id) ?? id,
          }))}
          recipientOptions={props.careTeamOptions}
        />
      </section>
    );
  }

  if (props.thread.length === 0) {
    return (
      <section
        data-feed-thread-detail="empty"
        className="flex items-center justify-center p-12"
        style={{ background: "var(--ui-canvas-soft)" }}
      >
        <EmptyState
          title="Pick a thread to read"
          description="Click a row on the left to read the conversation here. Reply at the bottom of the thread."
        />
      </section>
    );
  }

  const root = props.thread[0];
  if (root === undefined) {
    return null;
  }
  const studentName = props.studentIndex.get(root.studentId) ?? root.studentId;

  return (
    <section
      data-feed-thread-detail
      className="flex flex-col overflow-hidden"
      style={{ background: "var(--ui-surface)" }}
    >
      <header
        className="border-b px-6 py-4 flex items-start justify-between gap-4"
        style={{ borderColor: "var(--ui-hairline)" }}
      >
        <div className="min-w-0 flex-1">
          <h2
            className="font-semibold"
            style={{
              color: "var(--ui-ink)",
              fontSize: "var(--ui-text-title)",
            }}
          >
            {root.summary ?? oneLineFromBody(root.body)}
          </h2>
          <div
            className="mt-1"
            style={{
              color: "var(--ui-muted)",
              fontSize: "var(--ui-text-meta)",
            }}
          >
            About{" "}
            <Link href={`/students/${root.studentId}`}>{studentName}</Link> ·{" "}
            {props.thread.length} post{props.thread.length === 1 ? "" : "s"}
          </div>
        </div>
        <ThreadActions
          postId={root.id}
          pinned={root.pinnedAt !== undefined}
          snoozed={root.snoozedUntilAt !== undefined}
          archived={root.archivedAt !== undefined}
        />
      </header>
      <ol
        className="flex-1 overflow-y-auto px-6 py-4 flex flex-col gap-2"
        data-feed-thread-posts
      >
        {props.thread.map((p) => (
          <ActivityCard
            key={p.id}
            {...adaptPost(p, props.peopleIndex, props.peopleKindIndex)}
          />
        ))}
      </ol>
      {props.selectedThreadId !== null && (
        <div className="border-t" style={{ borderColor: "var(--ui-hairline)" }}>
          <div
            className="flex items-center gap-2 px-3 pt-2"
            style={{ fontSize: "var(--ui-text-meta)" }}
          >
            <ReplyModeLink
              href={`/feed${props.currentFolderQs}&thread=${encodeURIComponent(props.selectedThreadId)}&replyMode=reply`}
              label="Reply"
              active={props.replyMode === "reply"}
            />
            <ReplyModeLink
              href={`/feed${props.currentFolderQs}&thread=${encodeURIComponent(props.selectedThreadId)}&replyMode=reply-all`}
              label="Reply all"
              active={props.replyMode === "reply-all"}
            />
            <ReplyModeLink
              href={`/feed${props.currentFolderQs}&thread=${encodeURIComponent(props.selectedThreadId)}&replyMode=forward`}
              label="Forward"
              active={props.replyMode === "forward"}
            />
          </div>
          <Composer
            mode={props.replyMode}
            parentPostId={props.selectedThreadId}
            recipientOptions={props.careTeamOptions}
            {...(props.replyMode === "reply-all" && root.recipientPersonIds !== undefined
              ? { defaultRecipientPersonIds: root.recipientPersonIds }
              : {})}
            {...(props.replyMode === "forward"
              ? {
                  defaultBody: `\n\n— Forwarded —\n${root.body}`,
                  studentOptions: props.scopeStudentIds.map((id) => ({
                    id,
                    displayName: props.studentIndex.get(id) ?? id,
                  })),
                  defaultStudentId: root.studentId,
                }
              : {})}
          />
        </div>
      )}
    </section>
  );
}

function ReplyModeLink(props: {
  href: string;
  label: string;
  active: boolean;
}): ReactNode {
  return (
    <Link
      href={props.href}
      className="rounded-sm px-2 py-1"
      style={{
        background: props.active ? "var(--ui-canvas-soft-2)" : "transparent",
        color: props.active ? "var(--ui-ink)" : "var(--ui-muted)",
        fontWeight: props.active ? 600 : 400,
      }}
    >
      {props.label}
    </Link>
  );
}

/* ── helpers ─────────────────────────────────────────────── */

function adaptPost(
  p: FeedPost,
  peopleIndex: Map<string, string>,
  peopleKindIndex: Map<string, string>,
): {
  readonly id: string;
  readonly authorName: string;
  readonly authorRole?: string;
  readonly at: string;
  readonly kind: string;
  readonly tone: ActivityCardTone;
  readonly summary?: string;
  readonly body: ReactNode;
  readonly citations?: readonly string[];
  readonly drillRoute?: string;
} {
  const authorName =
    p.authorPersonId !== null
      ? (peopleIndex.get(p.authorPersonId) ?? p.authorPersonId)
      : (p.authorLabel ?? "Casework system");
  const authorRoleRaw =
    p.authorPersonId !== null
      ? peopleKindIndex.get(p.authorPersonId)
      : undefined;
  const authorRole =
    authorRoleRaw !== undefined
      ? authorRoleRaw.replace(/_/g, " ")
      : p.authorPersonId === null
        ? "automation"
        : undefined;
  // The feed plugin doesn't know domain kinds — render a
  // generic label/tone. The homepage (`/`) imports the
  // meetings plugin's MEETINGS_KIND_PRESENTATION for richer
  // chip labels; the feed inbox stays infra-neutral.
  const presentation = labelForKind(p.kind);
  return {
    id: p.id,
    authorName,
    ...(authorRole !== undefined ? { authorRole } : {}),
    at: p.publishedAt,
    kind: presentation.label,
    tone: presentation.tone,
    ...(p.summary !== undefined ? { summary: p.summary } : {}),
    body: p.body,
    ...(p.citations !== undefined && p.citations.length > 0
      ? { citations: p.citations }
      : {}),
    ...(p.drillRoute !== undefined ? { drillRoute: p.drillRoute } : {}),
  };
}

function labelForKind(kind: string): {
  readonly label: string;
  readonly tone: ActivityCardTone;
} {
  if (kind === "feed.message") return { label: "MESSAGE", tone: "neutral" };
  if (kind.startsWith("broadcast.")) return { label: "BROADCAST", tone: "info" };
  if (kind.startsWith("meeting.notice"))
    return { label: "NOTICE", tone: "info" };
  if (kind.startsWith("meeting.")) return { label: "MEETING", tone: "accent" };
  if (kind === "meeting.consent") return { label: "CONSENT", tone: "success" };
  return { label: "ACTIVITY", tone: "neutral" };
}

function oneLineFromBody(body: string): string {
  const trimmed = body.replace(/\s+/g, " ").trim();
  if (trimmed.length <= 80) return trimmed;
  return `${trimmed.slice(0, 77)}…`;
}

function formatRelative(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return iso;
  const now = Date.now();
  const diff = Math.floor((now - then) / 1000);
  if (diff < 30) return "just now";
  if (diff < 60) return `${String(diff)}s ago`;
  if (diff < 3600) return `${String(Math.floor(diff / 60))}m ago`;
  if (diff < 86400) return `${String(Math.floor(diff / 3600))}h ago`;
  if (diff < 86400 * 7) return `${String(Math.floor(diff / 86400))}d ago`;
  const d = new Date(then);
  const months = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ];
  return `${months[d.getMonth()] ?? ""} ${String(d.getDate())}`;
}
