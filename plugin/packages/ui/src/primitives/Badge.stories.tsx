import type { Meta, StoryObj } from "@storybook/react";
import { Badge } from "./Badge.js";

const meta: Meta<typeof Badge> = {
  title: "Primitives/Badge",
  component: Badge,
  parameters: { layout: "centered" },
  args: { children: "Sent", variant: "accent", size: "md" },
  argTypes: {
    variant: {
      control: "select",
      options: ["accent", "good", "warn", "danger", "muted"],
    },
    size: { control: "select", options: ["xs", "md"] },
  },
};

export default meta;
type Story = StoryObj<typeof Badge>;

export const Accent: Story = { args: { variant: "accent", children: "Sent" } };
export const Good: Story = { args: { variant: "good", children: "Acknowledged" } };
export const Warn: Story = { args: { variant: "warn", children: "Pending" } };
export const Danger: Story = { args: { variant: "danger", children: "Overdue" } };
export const Muted: Story = { args: { variant: "muted", children: "Draft" } };
export const Count: Story = {
  args: { variant: "warn", size: "xs", children: 4 },
};

export const AllVariants: Story = {
  render: () => (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
      <Badge variant="accent">Sent</Badge>
      <Badge variant="good">Acknowledged</Badge>
      <Badge variant="warn">Pending</Badge>
      <Badge variant="danger">Overdue</Badge>
      <Badge variant="muted">Draft</Badge>
    </div>
  ),
};
