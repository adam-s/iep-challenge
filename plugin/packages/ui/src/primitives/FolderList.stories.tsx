import type { Meta, StoryObj } from "@storybook/react";
import { FolderItem, FolderList } from "./FolderList.js";

const meta: Meta<typeof FolderList> = {
  title: "Primitives/FolderList",
  component: FolderList,
  parameters: { layout: "padded" },
  decorators: [
    (Story) => (
      <div
        style={{
          width: 224,
          background: "var(--ui-canvas-soft)",
          borderRight: "1px solid var(--ui-hairline)",
        }}
      >
        <Story />
      </div>
    ),
  ],
};
export default meta;
type Story = StoryObj<typeof FolderList>;

export const Folders: Story = {
  args: {
    title: "Folders",
    children: (
      <>
        <FolderItem href="#" icon="📥" label="Inbox" count={12} active />
        <FolderItem href="#" icon="✉️" label="Sent" />
        <FolderItem href="#" icon="🗑️" label="Trash" count={2} />
      </>
    ),
  },
};

export const Filters: Story = {
  args: {
    title: "Filters",
    children: (
      <>
        <FolderItem
          href="#"
          label="Action needed"
          dotColor="var(--ui-danger)"
          count={3}
          active
        />
        <FolderItem
          href="#"
          label="Notices"
          dotColor="var(--ui-accent)"
          count={5}
        />
        <FolderItem
          href="#"
          label="Schedule"
          dotColor="var(--ui-warn)"
          count={2}
        />
      </>
    ),
  },
};
