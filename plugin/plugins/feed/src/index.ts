/**
 * @plugin/plugin-feed — unified Post store + push API.
 *
 * See `src/apiRefs.ts` for the architectural thesis. This
 * file is the plugin manifest:
 *
 *   - Declares the `feed_posts` table via contributes.tables.
 *   - Registers the `feedApiRef` implementation backed by
 *     the SQLite store.
 *   - Applies the schema in activate() (idempotent
 *     CREATE TABLE IF NOT EXISTS).
 *   - Contributes a NavItemBlueprint for `/feed`, two
 *     PageBlueprints (`/feed` + `/feed/:threadId`), and the
 *     compose/reply server actions (M5a).
 */
import { definePlugin, type TableContribution } from "@plugin/core";
import { applySqliteSchema } from "@plugin/runtime";
import { NavItemBlueprint } from "@plugin/ui";
import { Inbox as InboxIcon } from "lucide-react";
import { feedApiRef, feedIndexRouteRef } from "./apiRefs.js";
import { bindFeedStoreDb, getFeedStore } from "./store.js";
import { feedDrafts, feedPosts } from "./tables.js";
import { feedPageExtensions } from "./pages.js";
import {
  archivePost,
  composePost,
  deleteDraft,
  forwardPost,
  markPostRead,
  pinPost,
  replyToPost,
  saveDraft,
  snoozePost,
} from "./actions.js";

export {
  feedApiRef,
  feedIndexRouteRef,
  threadDetailRouteRef,
  composePostActionRef,
  replyToPostActionRef,
  pinPostActionRef,
  snoozePostActionRef,
  archivePostActionRef,
  markPostReadActionRef,
  saveDraftActionRef,
  deleteDraftActionRef,
  forwardPostActionRef,
} from "./apiRefs.js";
export type {
  FeedApi,
  FeedPost,
  FeedPostTone,
  ListPostsOptions,
  PublishPostInput,
  ComposePostInput,
  ComposePostOutput,
  ReplyToPostInput,
  ReplyToPostOutput,
} from "./apiRefs.js";
export { feedPosts } from "./tables.js";
export type { FeedPostRow } from "./tables.js";

export default definePlugin({
  id: "feed",
  version: "0.0.0",
  contributes: {
    apiRefs: [feedApiRef],
    tables: {
      feedPosts: feedPosts as unknown as TableContribution,
      feedDrafts: feedDrafts as unknown as TableContribution,
    },
    serverActions: {
      composePost,
      replyToPost,
      forwardPost,
      pinPost,
      snoozePost,
      archivePost,
      markPostRead,
      saveDraft,
      deleteDraft,
    },
    extensions: [
      ...feedPageExtensions,
      NavItemBlueprint.create({
        name: "feed",
        routeRef: feedIndexRouteRef,
        label: "Feed",
        section: "App",
        order: 20,
        icon: InboxIcon,
      }),
    ],
  },
  activate(ctx) {
    const db = ctx.db.client() as Parameters<typeof bindFeedStoreDb>[0];
    applySqliteSchema(db, [feedPosts, feedDrafts]);
    bindFeedStoreDb(db);
    const store = getFeedStore();
    ctx.api.register(feedApiRef, store);
    ctx.logger.info(
      "feed: activated (SQLite-backed feed_posts table, push API ready)",
    );
  },
});
