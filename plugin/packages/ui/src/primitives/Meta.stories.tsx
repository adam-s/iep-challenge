import type { Meta as MetaT, StoryObj } from "@storybook/react";
import { Meta } from "./Meta.js";

const meta: MetaT<typeof Meta> = {
  title: "Atoms/Meta",
  component: Meta,
  parameters: { layout: "padded" },
};
export default meta;
type Story = StoryObj<typeof Meta>;

export const Muted: Story = { args: { children: "4 unread · Plan team" } };
export const Subtle: Story = {
  args: { children: "5/23/2026, 11:33 PM", tone: "subtle" },
};
export const InkSoft: Story = {
  args: { children: "Inline detail next to a row", tone: "ink-soft" },
};
export const Paragraph: Story = {
  args: {
    as: "p",
    children:
      "Block-level meta paragraph — used under a SectionHeader to explain what the section contains.",
  },
};
