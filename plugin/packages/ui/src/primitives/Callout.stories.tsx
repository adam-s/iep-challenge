import type { Meta, StoryObj } from "@storybook/react";
import { Callout } from "./Callout.js";

const meta: Meta<typeof Callout> = {
  title: "Containers/Callout",
  component: Callout,
  parameters: { layout: "padded" },
};
export default meta;
type Story = StoryObj<typeof Callout>;

export const Warn: Story = {
  args: {
    tone: "warn",
    title: "Annual safeguards delivery is due",
    children:
      "Last acknowledgement was 412 days ago. §300.504 requires once-per-year.",
  },
};
export const Success: Story = {
  args: {
    tone: "success",
    title: "All signatures collected",
    children: "The meeting can be adjourned to lock the record.",
  },
};
export const Danger: Story = {
  args: {
    tone: "danger",
    children: "Convene overdue · 3 days past scheduled time.",
  },
};
export const Accent: Story = {
  args: {
    tone: "accent",
    children:
      "Inbox stat callout — accent-soft fill, accent-soft border, ink text.",
  },
};
export const Neutral: Story = {
  args: {
    tone: "neutral",
    children: "Background informational note (canvas-soft + hairline).",
  },
};
