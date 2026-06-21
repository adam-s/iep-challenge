// inboxView — the inbox's business logic + non-UI state, lifted out of the
// page (component-logic-separation.md, server/selector pattern). Pure of
// React: it takes the request ctx, resolves + derives everything the screen
// needs, and returns a render-ready InboxVM. InboxView renders the VM with no
// API access. The one side effect — markRead on the opened thread — is
// intrinsic to "viewing the inbox," so it lives here, not in the view.
//
// Testable headless: assert the VM (rows, recipient-scoping, detail) without
// rendering.

import { accessControlApiRef, identityApiRef } from "@plugin/core";
import {
  appendFilterParams,
  applyQueryFilter,
  applySort,
  type Comparator,
  type PageRenderContext,
  type SortOption,
} from "@plugin/ui";
import { directoryApiRef, type Party } from "@plugin/plugin-directory";
import { documentApiRef, type Document } from "@plugin/document";
import { matterApiRef } from "@plugin/matter";
import { messageApiRef } from "./apiRefs.js";
import type { CandidateDocument } from "./components/DocumentPicker.js";
import type { CandidateParty } from "./components/RecipientPicker.js";
import type { ComposerMode } from "./components/useComposer.js";
import type { MessageProfile } from "./types.js";

const DEFAULT_MATTER_ID = "demo-001";
export const DEFAULT_THREAD_SORT = "recent";
export const THREAD_SORT_OPTIONS: readonly SortOption[] = [
  { value: "recent", label: "Most recent" },
  { value: "oldest", label: "Oldest" },
  { value: "unread", label: "Unread first" },
];
const MESSAGE_TYPES = new Set(["message", "phone_log", "email"]);

function previewBody(profile: MessageProfile): string {
  const lines = profile.body.split(/\r?\n/).filter((l) => l.trim().length > 0);
  return (lines[0] ?? "").slice(0, 140);
}
function getProfile(doc: Document): MessageProfile {
  return doc.profile as unknown as MessageProfile;
}

export interface ThreadRowVM {
  readonly rootId: string;
  readonly title: string;
  readonly direction: "To" | "From";
  readonly otherName: string;
  readonly preview: string;
  readonly unread: boolean;
  readonly href: string;
  readonly isActive: boolean;
}

export interface AttachmentChipVM {
  readonly documentId: string;
  readonly title: string;
  readonly typeLabel: string;
  readonly href: string;
}

export interface BubbleVM {
  readonly id: string;
  readonly authorInitials: string;
  readonly authorName: string;
  readonly authorKind: Party["kind"] | undefined;
  readonly authorRole: string;
  readonly bodyText: string;
  readonly timestamp: string;
  readonly isViewer: boolean;
  readonly attachments: readonly AttachmentChipVM[];
}

export interface ComposerDetailVM {
  readonly matterId: string;
  readonly matterTitle: string;
  readonly candidates: readonly CandidateParty[];
  readonly attachableDocuments: readonly CandidateDocument[];
  readonly mode: ComposerMode;
  readonly initialBody: string;
  readonly initialRecipientIds: readonly string[];
  readonly parentDocumentId?: string;
  readonly threadSubject?: string;
}

export type DetailVM =
  | { readonly kind: "composer"; readonly composer: ComposerDetailVM }
  | {
      readonly kind: "thread";
      readonly rootTitle: string;
      readonly count: number;
      readonly bubbles: readonly BubbleVM[];
      /** Message the footer's reply / reply-all / forward links target. */
      readonly replyToId: string;
    }
  | { readonly kind: "thread-empty" }
  | { readonly kind: "placeholder" };

export type InboxVM =
  | { readonly kind: "no-persona" }
  | {
      readonly kind: "ready";
      readonly matterParam: string;
      readonly threadQuery: string;
      readonly threadSort: string;
      readonly shown: number;
      readonly total: number;
      readonly rows: readonly ThreadRowVM[];
      readonly detail: DetailVM;
    };

export async function inboxView(ctx: PageRenderContext): Promise<InboxVM> {
  const identity = await ctx.getApi(identityApiRef);
  const persona = await identity.getActivePersona();
  if (persona === undefined || persona === null) {
    return { kind: "no-persona" };
  }

  const compose = ctx.searchParams.get("compose");
  const replyParam = ctx.searchParams.get("reply");
  const replyAllParam = ctx.searchParams.get("replyAll");
  const forwardParam = ctx.searchParams.get("forward");
  const threadParam = ctx.searchParams.get("thread");
  const matterParam = ctx.searchParams.get("matter") ?? DEFAULT_MATTER_ID;
  const threadQuery = (ctx.searchParams.get("q") ?? "").trim();
  const threadSort = ctx.searchParams.get("sort") ?? DEFAULT_THREAD_SORT;
  const isComposerActive =
    compose === "1" ||
    replyParam !== null ||
    replyAllParam !== null ||
    forwardParam !== null;

  const messages = await ctx.getApi(messageApiRef);
  const directory = await ctx.getApi(directoryApiRef);
  const docs = await ctx.getApi(documentApiRef);
  const matters = await ctx.getApi(matterApiRef);
  const accessControl = await ctx.getApi(accessControlApiRef);

  const rawInbox = await messages.listInbox(persona.id, { limit: 50 });
  const rawOutbox = await messages.listOutbox(persona.id, { limit: 50 });

  // Matter-scope gate via matter.read. (document.read has an "author always
  // reads" branch that would defeat matter scope here — a parent who legacy-
  // authored a message about another kid would still see it. The inbox gate
  // is strictly "persona has a directory edge to the matter" = matter.read.)
  const principal = { personId: persona.id, kind: persona.kind };
  const toMatterTarget = (doc: Document) => ({
    matterId: (doc as { readonly matterId?: string }).matterId ?? "",
  });
  const inbox = await accessControl.filterReadable(
    "matter.read",
    rawInbox,
    principal,
    toMatterTarget,
  );
  const outbox = await accessControl.filterReadable(
    "matter.read",
    rawOutbox,
    principal,
    toMatterTarget,
  );
  const inMatterScope = async (doc: Document): Promise<boolean> =>
    (await accessControl.canRead("matter.read", toMatterTarget(doc), principal))
      .ok;

  // Resolve + mark-read the open thread BEFORE computing unread flags, so the
  // row you just clicked doesn't paint unread for one more render. Recipient-
  // scope is the FERPA floor: getThreadForViewer returns only messages this
  // viewer authored or received, so a staff-only thread opened by URL renders
  // the empty-state and markRead's disclosure log fires only for the viewer's
  // own messages.
  let openThreadDocs: readonly Document[] = [];
  let openThreadInScope = false;
  if (threadParam !== null) {
    openThreadDocs = await messages.getThreadForViewer(threadParam, persona.id);
    const scopeChecks = await Promise.all(
      openThreadDocs.map((d) => inMatterScope(d)),
    );
    openThreadInScope = openThreadDocs.length > 0 && scopeChecks.every(Boolean);
    if (openThreadInScope) {
      for (const m of openThreadDocs) {
        await messages.markRead(m.id, persona.id, persona.kind);
      }
    }
  }

  interface ThreadRowData {
    readonly rootId: string;
    readonly rootDoc: Document;
    readonly latest: Document;
    readonly unread: boolean;
  }
  const latestByRoot = new Map<string, Document>();
  for (const m of [...inbox, ...outbox]) {
    const rootId = getProfile(m).threadRootDocumentId ?? m.id;
    const existing = latestByRoot.get(rootId);
    if (existing === undefined || existing.updatedAt < m.updatedAt) {
      latestByRoot.set(rootId, m);
    }
  }
  const inboundLatestIds = [...latestByRoot.values()]
    .filter((m) => m.authorPartyId !== persona.id)
    .map((m) => m.id);
  const unreadIds = await messages.listUnreadDocumentIds(
    persona.id,
    inboundLatestIds,
  );
  const allRows: readonly ThreadRowData[] = [...latestByRoot.entries()]
    .map(([rootId, latest]): ThreadRowData | undefined => {
      const rootDoc = latest.id === rootId ? latest : docs.getDocument(rootId);
      if (rootDoc === undefined) return undefined;
      const unread =
        latest.authorPartyId !== persona.id && unreadIds.has(latest.id);
      return { rootId, rootDoc, latest, unread };
    })
    .filter((r): r is ThreadRowData => r !== undefined);

  // The "other party" of a thread row: for an outbound latest, the first
  // recipient; for inbound, the author.
  const otherPartyIdOf = (row: ThreadRowData): string =>
    row.latest.authorPartyId === persona.id
      ? (getProfile(row.latest).recipientPartyIds[0] ?? row.rootDoc.authorPartyId)
      : row.latest.authorPartyId;

  const filtered = applyQueryFilter(allRows, threadQuery, [
    (row) => row.rootDoc.title,
    (row) => previewBody(getProfile(row.latest)),
    (row) => directory.getById(otherPartyIdOf(row))?.displayName ?? "",
  ]);
  const COMPARATORS: Readonly<Record<string, Comparator<ThreadRowData>>> = {
    recent: (a, b) => (a.latest.updatedAt < b.latest.updatedAt ? 1 : -1),
    oldest: (a, b) => (a.latest.updatedAt < b.latest.updatedAt ? -1 : 1),
    unread: (a, b) =>
      a.unread !== b.unread
        ? a.unread
          ? -1
          : 1
        : a.latest.updatedAt < b.latest.updatedAt
          ? 1
          : -1,
  };
  const sorted = applySort(filtered, threadSort, COMPARATORS, DEFAULT_THREAD_SORT);

  const rows: readonly ThreadRowVM[] = sorted.map((row) => {
    const otherId = otherPartyIdOf(row);
    const params = new URLSearchParams();
    params.set("thread", row.rootId);
    appendFilterParams(params, {
      query: threadQuery,
      sort: threadSort,
      defaultSort: DEFAULT_THREAD_SORT,
    });
    return {
      rootId: row.rootId,
      title: row.rootDoc.title,
      direction: row.latest.authorPartyId === persona.id ? "To" : "From",
      otherName: directory.getById(otherId)?.displayName ?? otherId,
      preview: previewBody(getProfile(row.latest)),
      unread: row.unread,
      href: `/messages?${params.toString()}`,
      isActive: threadParam === row.rootId,
    };
  });

  // --- detail pane: composer | thread | thread-empty | placeholder ---
  let detail: DetailVM;
  if (isComposerActive) {
    let mode: ComposerMode = "compose";
    let initialBody = "";
    let initialRecipientIds: readonly string[] = [];
    let parentDocumentId: string | undefined;
    let composerMatterId = matterParam;
    let threadSubject: string | undefined;

    const rootTitleOf = (parent: Document): string => {
      const p = getProfile(parent);
      const rootId = p.threadRootDocumentId ?? parent.id;
      const root = rootId === parent.id ? parent : docs.getDocument(rootId);
      return root?.title ?? parent.title;
    };

    if (replyParam !== null) {
      mode = "reply";
      const parent = docs.getDocument(replyParam);
      if (parent !== undefined && parent.type === "message") {
        initialRecipientIds = [parent.authorPartyId].filter(
          (id) => id !== persona.id,
        );
        parentDocumentId = parent.id;
        composerMatterId = parent.matterId;
        threadSubject = rootTitleOf(parent);
      }
    } else if (replyAllParam !== null) {
      mode = "replyAll";
      const parent = docs.getDocument(replyAllParam);
      if (parent !== undefined && parent.type === "message") {
        const merged = new Set<string>(getProfile(parent).recipientPartyIds);
        merged.add(parent.authorPartyId);
        merged.delete(persona.id);
        initialRecipientIds = [...merged];
        parentDocumentId = parent.id;
        composerMatterId = parent.matterId;
        threadSubject = rootTitleOf(parent);
      }
    } else if (forwardParam !== null) {
      mode = "forward";
      const fwd = docs.getDocument(forwardParam);
      if (fwd !== undefined && fwd.type === "message") {
        const quoted = getProfile(fwd)
          .body.split(/\r?\n/)
          .map((line) => `> ${line}`)
          .join("\n");
        initialBody = `\n\n---------- Forwarded message ----------\n${quoted}`;
        composerMatterId = fwd.matterId;
        threadSubject = fwd.title;
      }
    }

    const teamIds = directory.listPartyIdsForMatter(composerMatterId, [
      "case_manager",
      "family",
      "teacher",
      "student",
    ]);
    const candidateIds = new Set<string>(teamIds);
    for (const id of initialRecipientIds) candidateIds.add(id);
    candidateIds.delete(persona.id);
    const candidates: readonly CandidateParty[] = directory
      .getByIds([...candidateIds])
      .map((p) => ({
        id: p.id,
        displayName: p.displayName,
        role: p.role,
        initials: p.initials,
        kind: p.kind,
      }));

    const allMatterDocs = docs
      .listDocumentsForMatter(composerMatterId)
      .filter((d) => !MESSAGE_TYPES.has(d.type));
    const resolveDocTarget = (
      d: Document,
    ): Readonly<Record<string, unknown>> => ({
      matterId: d.matterId,
      authorPartyId: d.authorPartyId,
      // state is load-bearing: document.read's family/student allowlist
      // denies when it's absent.
      state: d.state,
    });
    const attachableDocs = [
      ...(await accessControl.filterReadable(
        "document.read",
        allMatterDocs,
        principal,
        resolveDocTarget,
      )),
    ].sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));

    // Per-recipient attachment visibility in ONE edge-load (not one per
    // candidate). Each principal carries its own id.
    const candidatePrincipals = candidates.map((c) => ({
      personId: c.id,
      kind: c.kind,
    }));
    const readableByPrincipal =
      await accessControl.filterReadableForPrincipals(
        "document.read",
        attachableDocs,
        candidatePrincipals,
        resolveDocTarget,
      );
    const attachableDocuments: readonly CandidateDocument[] = attachableDocs.map(
      (d) => ({
        id: d.id,
        title: d.title,
        type: d.type,
        typeLabel: docs.getTypeDefinition(d.type)?.label ?? d.type,
        updatedAt: d.updatedAt,
        visibleTo: candidates
          .map((c) => c.id)
          .filter(
            (id) =>
              (readableByPrincipal.get(id) ?? []).some((d2) => d2.id === d.id),
          ),
      }),
    );

    detail = {
      kind: "composer",
      composer: {
        matterId: composerMatterId,
        matterTitle:
          matters.getMatter(composerMatterId)?.title ?? composerMatterId,
        candidates,
        attachableDocuments,
        mode,
        initialBody,
        initialRecipientIds,
        ...(parentDocumentId !== undefined ? { parentDocumentId } : {}),
        ...(threadSubject !== undefined ? { threadSubject } : {}),
      },
    };
  } else if (threadParam !== null) {
    const root = openThreadDocs[0];
    if (!openThreadInScope || root === undefined) {
      detail = { kind: "thread-empty" };
    } else {
      const bubbles: readonly BubbleVM[] = openThreadDocs.map((m) => {
        const author = directory.getById(m.authorPartyId);
        const ids = getProfile(m).attachedDocumentIds ?? [];
        const attachments: readonly AttachmentChipVM[] = ids
          .map((id) => {
            const doc = docs.getDocument(id);
            if (doc === undefined) return undefined;
            return {
              documentId: doc.id,
              title: doc.title,
              typeLabel: docs.getTypeDefinition(doc.type)?.label ?? doc.type,
              href: `/matters/${doc.matterId}/documents/${doc.id}`,
            };
          })
          .filter((c): c is AttachmentChipVM => c !== undefined);
        return {
          id: m.id,
          authorInitials: author?.initials ?? "?",
          authorName: author?.displayName ?? m.authorPartyId,
          authorKind: author?.kind,
          authorRole: author?.role ?? "",
          bodyText: getProfile(m).body,
          timestamp: m.createdAt,
          isViewer: m.authorPartyId === persona.id,
          attachments,
        };
      });
      detail = {
        kind: "thread",
        rootTitle: root.title,
        count: openThreadDocs.length,
        bubbles,
        replyToId: openThreadDocs[openThreadDocs.length - 1]?.id ?? root.id,
      };
    }
  } else {
    detail = { kind: "placeholder" };
  }

  return {
    kind: "ready",
    matterParam,
    threadQuery,
    threadSort,
    shown: rows.length,
    total: allRows.length,
    rows,
    detail,
  };
}
