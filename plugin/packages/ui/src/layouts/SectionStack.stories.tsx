import type { Meta, StoryObj } from "@storybook/react";
import { SectionStack } from "./SectionStack.js";

const meta: Meta<typeof SectionStack> = {
  title: "Layouts/SectionStack",
  component: SectionStack,
  parameters: { layout: "padded" },
  argTypes: {
    level: {
      control: "select",
      options: ["tight", "related", "section", "block", "region"],
    },
  },
};

export default meta;
type Story = StoryObj<typeof SectionStack>;

function SamplePanel({ label }: { label: string }) {
  return (
    <div
      style={{
        padding: 16,
        background: "var(--ui-surface)",
        border: "1px solid var(--ui-hairline)",
        borderRadius: 6,
        color: "var(--ui-ink)",
      }}
    >
      {label}
    </div>
  );
}

export const Tight: Story = {
  args: { level: "tight" },
  render: (args) => (
    <div style={{ width: 320 }}>
      <SectionStack {...args}>
        <SamplePanel label="Within a component" />
        <SamplePanel label="(icon + label)" />
        <SamplePanel label="8px between" />
      </SectionStack>
    </div>
  ),
};

export const Related: Story = {
  args: { level: "related" },
  render: (args) => (
    <div style={{ width: 320 }}>
      <SectionStack {...args}>
        <SamplePanel label="Between related items" />
        <SamplePanel label="(rows in a list)" />
        <SamplePanel label="12px between" />
      </SectionStack>
    </div>
  ),
};

export const Section: Story = {
  args: { level: "section" },
  render: (args) => (
    <div style={{ width: 320 }}>
      <SectionStack {...args}>
        <SamplePanel label="Between sections" />
        <SamplePanel label="(People ↔ Decisions)" />
        <SamplePanel label="24px between" />
      </SectionStack>
    </div>
  ),
};

export const Block: Story = {
  args: { level: "block" },
  render: (args) => (
    <div style={{ width: 320 }}>
      <SectionStack {...args}>
        <SamplePanel label="Between independent blocks" />
        <SamplePanel label="(header ↔ body)" />
        <SamplePanel label="40px between" />
      </SectionStack>
    </div>
  ),
};

export const AllLevels: Story = {
  render: () => (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 24, maxWidth: 720 }}>
      {(["tight", "related", "section", "block"] as const).map((level) => (
        <div key={level}>
          <div
            style={{
              fontSize: 11,
              fontWeight: 600,
              textTransform: "uppercase",
              letterSpacing: "0.12em",
              color: "var(--ui-muted)",
              marginBottom: 8,
            }}
          >
            level="{level}"
          </div>
          <SectionStack level={level}>
            <SamplePanel label="A" />
            <SamplePanel label="B" />
            <SamplePanel label="C" />
          </SectionStack>
        </div>
      ))}
    </div>
  ),
};
