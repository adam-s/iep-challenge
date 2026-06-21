import type { Meta, StoryObj } from "@storybook/react";
import { MetaList } from "./MetaList.js";

const meta: Meta<typeof MetaList> = {
  title: "Primitives/MetaList",
  component: MetaList,
  parameters: { layout: "centered" },
  argTypes: {
    size: { control: "select", options: ["xs", "sm"] },
  },
};

export default meta;
type Story = StoryObj<typeof MetaList>;

export const Plain: Story = {
  args: {
    items: ["Grade 8", "Spanish", "FIE Dec 28, 2024"],
  },
};

export const LabeledItems: Story = {
  args: {
    items: [
      { label: "Sent", value: "May 18" },
      { label: "Acknowledged", value: "May 19" },
    ],
  },
};

export const Mixed: Story = {
  args: {
    items: [
      "3 unread",
      { label: "Audience", value: "Parents" },
      "last activity 2h ago",
    ],
  },
};

export const Tiny: Story = {
  args: {
    items: ["Grade 8", "Spanish", "FIE Dec 28, 2024"],
    size: "xs",
  },
};
