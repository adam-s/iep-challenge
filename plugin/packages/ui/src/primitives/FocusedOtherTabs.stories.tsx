import type { Meta, StoryObj } from "@storybook/react";
import { FocusedOtherTabs } from "./FocusedOtherTabs.js";

const meta: Meta<typeof FocusedOtherTabs> = {
  title: "Primitives/FocusedOtherTabs",
  component: FocusedOtherTabs,
  parameters: { layout: "padded" },
};
export default meta;
type Story = StoryObj<typeof FocusedOtherTabs>;

export const FocusedActive: Story = {
  args: {
    activeId: "focused",
    tabs: [
      { id: "focused", label: "Focused", href: "#", count: 8 },
      { id: "other", label: "Other", href: "#", count: 4 },
    ],
  },
};

export const OtherActive: Story = {
  args: {
    activeId: "other",
    tabs: [
      { id: "focused", label: "Focused", href: "#", count: 8 },
      { id: "other", label: "Other", href: "#", count: 4 },
    ],
  },
};
