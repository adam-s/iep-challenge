---
id: activity-feed
title: ActivityFeed
sidebar_position: 7
---

# ActivityFeed

Composer + post stream — used on the center pane of `DetailWorkspace`
when the active tab is a chronological feed (decisions, audit
events, consent records, notices). Modeled on the Salesforce
Health-Cloud case-feed.

Three slots:

- `composer` (optional) — a card at the top with a tab strip
  (Email / Log a call / Internal post) + a `<TextArea>` + send
  button. Owned by the consumer; the primitive renders whatever
  ReactNode is passed.
- `filterBar` (optional) — a row above the posts (e.g. "All updates
  · most recent" with a post count on the right).
- `posts` — array of `ActivityPost` (`{ id, authorName, authorRole?,
  at, badge?, summary?, body }`).

`emptyMessage` slot renders when `posts` is empty.

```tsx
<ActivityFeed
  composer={<Composer mode={mode} onModeChange={setMode} />}
  filterBar={<span>{posts.length} posts</span>}
  posts={posts}
  emptyMessage="No activity yet. The first decision will appear here."
/>
```

Story: `Primitives/ActivityFeed` (PostsOnly / Empty / WithFilterBar).
