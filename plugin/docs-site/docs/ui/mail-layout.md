---
id: mail-layout
title: MailLayout (Outlook 3-pane)
sidebar_position: 8
---

# MailLayout — Outlook 3-pane mail

The `/feed` and `/feed/[threadId]` pages use the Outlook
desktop/web 3-pane idiom: folder rail on the far left, mail-row
list in the middle, reading pane on the right. Selecting a
thread keeps the list visible with the active row highlighted
(accent left-edge bar + canvas-soft-2 background).

The visual chrome stays in our family — Geist + Linear indigo
+ hairline borders. No Outlook lavender or skeuomorphic
gradients; we're borrowing the layout idiom, not the brand.

## Composition

```tsx
<MailLayout
  titleBar={{ icon: "📨", title: "Inbox", meta: <span>12 threads</span> }}
  folders={
    <>
      <FolderList title="Folders">
        <FolderItem href="/feed" icon="📥" label="Inbox" count={12} active />
        <FolderItem href="/feed?folder=sent" icon="✉️" label="Sent" />
      </FolderList>
      <FolderList title="Filters">
        <FolderItem
          href="/feed?tab=focused"
          label="Action needed"
          dotColor="var(--ui-danger)"
          count={3}
        />
      </FolderList>
    </>
  }
  listTabs={
    <FocusedOtherTabs
      activeId="focused"
      tabs={[
        { id: "focused", label: "Focused", href: "/feed?tab=focused", count: 8 },
        { id: "other", label: "Other", href: "/feed?tab=other", count: 4 },
      ]}
    />
  }
  list={
    <>
      <MailGroupHeader label="Today" count={3} />
      <ul className="flex flex-col">
        <li>
          <MailRow
            href={`/feed/${threadId}`}
            senderName="Casey Liu"
            subject="Consent for evaluation — Annie K."
            preview="Hi Pat — I'm requesting your consent…"
            timestamp="2:34 PM"
            unread
          />
        </li>
      </ul>
    </>
  }
  reading={selectedThread !== undefined ? <ThreadReader /> : undefined}
  readingEmpty={<p>Select a thread to read it here.</p>}
/>
```

## The five primitives

- **`MailLayout`** — the 3-pane shell (folders + list + reading).
  Folders pane appears at `lg` (≥1024px); below that the list takes
  the full content width and the reading pane shows on `md` (≥768px).
- **`MailRow`** — single mail-list item. Avatar circle + sender + time
  on line 1, subject + paperclip + unread dot on line 2, preview on
  line 3. Selected state gets the left-edge accent bar.
- **`MailGroupHeader`** — small uppercase subtle label between date-
  grouped rows ("Today" / "Yesterday" / "This week" / "Older"). Sticks
  to the top of the list pane as the user scrolls.
- **`FocusedOtherTabs`** — Outlook's two-pill segmented control above
  the list. Each tab is a real `<a>` with its own URL (`?tab=focused`,
  `?tab=other`), so deep-linking works.
- **`FolderList` + `FolderItem`** — the left rail's folders / labels.
  Each item is its own URL (`/feed`, `/feed?folder=sent`, etc.).
  Active state matches Outlook's accent-soft pill.

## Date-bucketing helper

The messages plugin provides
[`plugins/messages/src/components/mailGroups.ts`](https://github.com/adamsohn/waypoint/blob/main/plugin/plugins/messages/src/components/mailGroups.ts)
with `bucketForDate()` and `formatTimestamp()` so list pages don't
have to re-derive Today / Yesterday / This-week labels.

## Stories

- `Templates/MailLayout` (ListOnly / WithReadingPane)
- `Primitives/MailRow` (Read / Unread / Selected / WithAttachment)
- `Primitives/MailGroupHeader` (Today / Yesterday / ThisWeek / Older)
- `Primitives/FocusedOtherTabs` (FocusedActive / OtherActive)
- `Primitives/FolderList` (Folders / Filters)
