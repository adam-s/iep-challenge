import type { Meta, StoryObj } from "@storybook/react";
import { MailGroupHeader } from "./MailGroupHeader.js";

const meta: Meta<typeof MailGroupHeader> = {
  title: "Primitives/MailGroupHeader",
  component: MailGroupHeader,
  parameters: { layout: "padded" },
  decorators: [
    (Story) => (
      <div style={{ width: 360, background: "var(--ui-surface)" }}>
        <Story />
      </div>
    ),
  ],
};
export default meta;
type Story = StoryObj<typeof MailGroupHeader>;

export const Today: Story = { args: { label: "Today", count: 4 } };
export const Yesterday: Story = { args: { label: "Yesterday", count: 1 } };
export const ThisWeek: Story = { args: { label: "This week", count: 6 } };
export const Older: Story = { args: { label: "Older" } };
