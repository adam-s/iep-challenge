import type { Meta, StoryObj } from "@storybook/react";
import { FacetLink } from "./FacetLink.js";

const meta: Meta<typeof FacetLink> = {
  title: "Containers/FacetLink",
  component: FacetLink,
  parameters: { layout: "padded" },
  decorators: [
    (Story) => (
      <div style={{ width: 240, background: "var(--ui-canvas-soft)" }}>
        <Story />
      </div>
    ),
  ],
};
export default meta;
type Story = StoryObj<typeof FacetLink>;

export const Inactive: Story = {
  args: {
    href: "#",
    label: "Action needed",
    dotColor: "var(--ui-danger)",
    count: 2,
  },
};
export const Active: Story = {
  args: {
    href: "#",
    label: "Action needed",
    dotColor: "var(--ui-danger)",
    count: 2,
    active: true,
  },
};
export const NoCount: Story = {
  args: { href: "#", label: "Active", dotColor: "var(--ui-accent)" },
};
