import type { Meta, StoryObj } from "@storybook/react";
import { Body } from "./Body.js";

const meta: Meta<typeof Body> = {
  title: "Atoms/Body",
  component: Body,
  parameters: { layout: "padded" },
};
export default meta;
type Story = StoryObj<typeof Body>;

export const Ink: Story = { args: { children: "Default body text." } };
export const InkSoft: Story = {
  args: { children: "Slightly muted body text.", tone: "ink-soft" },
};
export const Medium: Story = {
  args: { children: "Mail-list sender name", weight: 500 },
};
export const Semibold: Story = {
  args: { children: "Unread subject line", weight: 600 },
};
