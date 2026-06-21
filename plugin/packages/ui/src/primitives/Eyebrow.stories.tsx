import type { Meta, StoryObj } from "@storybook/react";
import { Eyebrow } from "./Eyebrow.js";

const meta: Meta<typeof Eyebrow> = {
  title: "Atoms/Eyebrow",
  component: Eyebrow,
  parameters: { layout: "padded" },
};
export default meta;
type Story = StoryObj<typeof Eyebrow>;

export const Muted: Story = { args: { children: "Folders" } };
export const Sidebar: Story = {
  args: { children: "Admin", tone: "sidebar" },
  decorators: [
    (Story) => (
      <div className="bg-sidebar-bg p-3">
        <Story />
      </div>
    ),
  ],
};
export const Accent: Story = {
  args: { children: "Action needed", tone: "accent" },
};

export const Heading: Story = {
  args: { children: "Decisions captured", as: "h3" },
};
