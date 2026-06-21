import type { Meta, StoryObj } from "@storybook/react";
import { MailRow } from "./MailRow.js";

const meta: Meta<typeof MailRow> = {
  title: "Primitives/MailRow",
  component: MailRow,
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
type Story = StoryObj<typeof MailRow>;

export const Read: Story = {
  args: {
    href: "#",
    senderName: "Casey Liu",
    subject: "Annie K. — IEP meeting times",
    preview: "Sharing three candidate slots for next week's annual.",
    timestamp: "9:48 AM",
  },
};

export const Unread: Story = {
  args: {
    href: "#",
    senderName: "Sam Davies",
    subject: "Weekly update — Annie K.",
    preview: "Quick note: Annie hit her reading-fluency target this week.",
    timestamp: "11:12 AM",
    unread: true,
  },
};

export const Selected: Story = {
  args: {
    href: "#",
    senderName: "System",
    subject: "Prior Written Notice — Marco R. services",
    preview: "A Prior Written Notice was issued for the service…",
    timestamp: "2:34 PM",
    unread: true,
    selected: true,
  },
};

export const WithAttachment: Story = {
  args: {
    href: "#",
    senderName: "Tia Brooks",
    subject: "Updated goals draft (with rubric)",
    preview: "See attached. Let me know what we should tweak.",
    timestamp: "Yesterday",
    hasAttachment: true,
  },
};
