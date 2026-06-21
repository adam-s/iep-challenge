import type { Meta, StoryObj } from "@storybook/react";
import { ItemRow } from "./ItemRow.js";
import { Badge } from "./Badge.js";

const meta: Meta<typeof ItemRow> = {
  title: "Primitives/ItemRow",
  component: ItemRow,
  parameters: { layout: "padded" },
  argTypes: {
    variant: { control: "select", options: ["flat", "card", "list"] },
    density: { control: "select", options: ["comfortable", "compact"] },
  },
};

export default meta;
type Story = StoryObj<typeof ItemRow>;

export const Simple: Story = {
  args: { primary: "Initial evaluation consent", variant: "card" },
  render: (args) => (
    <div style={{ width: 480 }}>
      <ItemRow {...args} />
    </div>
  ),
};

export const WithSecondary: Story = {
  args: {
    primary: "Annie Kowalski",
    secondary: "Scheduled 5/23/2026",
    variant: "card",
  },
  render: (args) => (
    <div style={{ width: 480 }}>
      <ItemRow {...args} />
    </div>
  ),
};

export const WithTrailingBadge: Story = {
  args: {
    primary: "Annie Kowalski",
    secondary: "Scheduled 5/23/2026",
    variant: "card",
    trailing: <Badge variant="accent">Convene · in 1d</Badge>,
  },
  render: (args) => (
    <div style={{ width: 480 }}>
      <ItemRow {...args} />
    </div>
  ),
};

export const InList: Story = {
  render: () => (
    <ul style={{ width: 480, display: "flex", flexDirection: "column", gap: 8 }}>
      <ItemRow
        as="li"
        variant="card"
        primary="Annie Kowalski"
        secondary="Scheduled 5/23/2026"
        trailing={<Badge variant="accent">Convene · in 1d</Badge>}
      />
      <ItemRow
        as="li"
        variant="card"
        primary="Esha Hassan"
        secondary="Scheduled 5/21/2026"
        trailing={<Badge variant="danger">Notice overdue</Badge>}
      />
      <ItemRow
        as="li"
        variant="card"
        primary="Lila Chen"
        secondary="Finalized 5/9/2026"
        trailing={<Badge variant="good">Finalized · 12d ago</Badge>}
      />
    </ul>
  ),
};

export const Clickable: Story = {
  args: {
    primary: "Open meeting →",
    variant: "card",
    href: "#",
  },
  render: (args) => (
    <div style={{ width: 320 }}>
      <ItemRow {...args} />
    </div>
  ),
};
