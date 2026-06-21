import type { Meta, StoryObj } from "@storybook/react";
import { LinkButton } from "./LinkButton.js";

const meta: Meta<typeof LinkButton> = {
  title: "Atoms/LinkButton",
  component: LinkButton,
  parameters: { layout: "padded" },
};
export default meta;
type Story = StoryObj<typeof LinkButton>;

export const Solid: Story = {
  args: { href: "#", children: "+ New broadcast" },
};
export const Outline: Story = {
  args: { href: "#", variant: "outline", children: "Export" },
};
export const Subtle: Story = {
  args: { href: "#", variant: "subtle", children: "Skip" },
};
export const Medium: Story = {
  args: { href: "#", size: "md", children: "Continue" },
};
