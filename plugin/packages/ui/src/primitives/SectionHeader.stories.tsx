import type { Meta, StoryObj } from "@storybook/react";
import { SectionHeader } from "./SectionHeader.js";

const meta: Meta<typeof SectionHeader> = {
  title: "Primitives/SectionHeader",
  component: SectionHeader,
  parameters: { layout: "padded" },
  args: { label: "Decisions" },
  argTypes: {
    size: { control: "select", options: ["sm", "md"] },
  },
};

export default meta;
type Story = StoryObj<typeof SectionHeader>;

export const Default: Story = {
  args: { label: "Decisions" },
};

export const WithCount: Story = {
  args: { label: "Decisions", count: 3 },
};

export const WithAction: Story = {
  args: {
    label: "Activity",
    count: 47,
    action: <a href="#">See all →</a>,
  },
};

export const SizeMd: Story = {
  args: { label: "Decisions", count: 3, size: "md" },
};

export const InContext: Story = {
  render: () => (
    <div style={{ display: "flex", flexDirection: "column", gap: 12, width: 480 }}>
      <SectionHeader label="People" count={4} />
      <p style={{ color: "var(--ui-muted)", fontSize: "var(--ui-text-body)" }}>
        Section content goes here. The header's job is to introduce
        a slice of the surface — uppercase eyebrow, optional count
        chip, optional drill-in action.
      </p>
    </div>
  ),
};
