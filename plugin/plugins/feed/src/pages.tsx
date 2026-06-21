/**
 * @plugin/plugin-feed — page contributions (M5a).
 */
import { PageBlueprint } from "@plugin/ui";
import { InboxPage } from "./pages/InboxPage.js";
import { ThreadPage } from "./pages/ThreadPage.js";

export const feedIndexPageBlueprint = PageBlueprint.create({
  name: "feed-index",
  path: "/feed",
  title: "Feed",
  render: InboxPage,
});

export const feedThreadPageBlueprint = PageBlueprint.create({
  name: "feed-thread",
  path: "/feed/:threadId",
  title: "Thread",
  render: ThreadPage,
});

export const feedPageExtensions = [
  feedIndexPageBlueprint,
  feedThreadPageBlueprint,
];
