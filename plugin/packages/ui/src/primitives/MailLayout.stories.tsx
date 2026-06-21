import type { Meta, StoryObj } from "@storybook/react";
import { FocusedOtherTabs } from "./FocusedOtherTabs.js";
import { FolderItem, FolderList } from "./FolderList.js";
import { MailGroupHeader } from "./MailGroupHeader.js";
import { MailLayout } from "./MailLayout.js";
import { MailRow } from "./MailRow.js";

const meta: Meta<typeof MailLayout> = {
  title: "Templates/MailLayout",
  component: MailLayout,
  parameters: { layout: "fullscreen" },
};
export default meta;
type Story = StoryObj<typeof MailLayout>;

const folders = (
  <>
    <FolderList title="Folders">
      <FolderItem href="#" icon="📥" label="Inbox" count={12} active />
      <FolderItem href="#" icon="✉️" label="Sent" />
      <FolderItem href="#" icon="📢" label="Broadcasts" />
    </FolderList>
    <FolderList title="Filters">
      <FolderItem
        href="#"
        label="Action needed"
        dotColor="var(--ui-danger)"
        count={3}
      />
      <FolderItem href="#" label="Active" dotColor="var(--ui-accent)" />
      <FolderItem
        href="#"
        label="Earlier"
        dotColor="var(--ui-subtle)"
        count={4}
      />
    </FolderList>
  </>
);

const listTabs = (
  <FocusedOtherTabs
    activeId="focused"
    tabs={[
      { id: "focused", label: "Focused", href: "#", count: 8 },
      { id: "other", label: "Other", href: "#", count: 4 },
    ]}
  />
);

const list = (
  <>
    <MailGroupHeader label="Today" count={3} />
    <ul className="flex flex-col">
      <li>
        <MailRow
          href="#"
          senderName="System"
          subject="Prior Written Notice — Marco R. services"
          preview="A Prior Written Notice was issued for the service…"
          timestamp="2:34 PM"
          unread
          selected
        />
      </li>
      <li>
        <MailRow
          href="#"
          senderName="Sam Davies"
          subject="Weekly update — Annie K."
          preview="Quick note: Annie hit her reading-fluency target this week."
          timestamp="11:12 AM"
          unread
          hasAttachment
        />
      </li>
      <li>
        <MailRow
          href="#"
          senderName="Casey Liu"
          subject="Annie K. — IEP meeting times"
          preview="Sharing three candidate slots for next week's annual."
          timestamp="9:48 AM"
        />
      </li>
    </ul>
    <MailGroupHeader label="Yesterday" count={1} />
    <ul className="flex flex-col">
      <li>
        <MailRow
          href="#"
          senderName="Casey Liu"
          subject="Consent for evaluation — Annie K."
          preview="Hi Pat — I'm requesting your consent to begin…"
          timestamp="Yesterday"
        />
      </li>
    </ul>
  </>
);

export const ListOnly: Story = {
  args: {
    titleBar: {
      icon: "📨",
      title: "Inbox",
      meta: <span>12 threads · 2 unread</span>,
    },
    folders,
    listTabs,
    list,
    readingEmpty: (
      <div
        className="flex h-full items-center justify-center px-12 text-center"
        style={{ color: "var(--ui-muted)" }}
      >
        <p>Select a thread to read it here.</p>
      </div>
    ),
  },
};

export const WithReadingPane: Story = {
  args: {
    titleBar: {
      icon: "📨",
      title: "Inbox",
      meta: <span>12 threads · 2 unread</span>,
    },
    folders,
    listTabs,
    list,
    reading: (
      <div className="flex h-full flex-col">
        <header
          className="border-b px-6 py-4"
          style={{
            background: "var(--ui-surface)",
            borderColor: "var(--ui-hairline)",
          }}
        >
          <h1
            style={{
              fontSize: "var(--ui-text-title)",
              fontWeight: 600,
              color: "var(--ui-ink)",
            }}
          >
            Prior Written Notice — Marco R. services
          </h1>
          <p
            className="mt-1"
            style={{
              fontSize: "var(--ui-text-meta)",
              color: "var(--ui-muted)",
            }}
          >
            1 message · 3 participants · Plan team
          </p>
        </header>
        <div className="flex-1 overflow-y-auto px-6 py-4">
          <p style={{ color: "var(--ui-ink)" }}>
            A Prior Written Notice was issued for the services change to
            Marco R.'s IEP. Please acknowledge receipt.
          </p>
        </div>
      </div>
    ),
  },
};
