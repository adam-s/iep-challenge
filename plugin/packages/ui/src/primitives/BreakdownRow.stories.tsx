import type { Meta, StoryObj } from "@storybook/react";
import { BreakdownRow } from "./BreakdownRow.js";

const meta: Meta<typeof BreakdownRow> = {
  title: "Primitives/BreakdownRow",
  component: BreakdownRow,
  parameters: { layout: "centered" },
};
export default meta;
type Story = StoryObj<typeof BreakdownRow>;

export const Accent: Story = {
  render: () => (
    <ul style={{ width: 240 }} className="flex flex-col gap-1.5">
      <BreakdownRow label="Case manager" count={4} total={30} />
      <BreakdownRow label="Family / guardian" count={10} total={30} />
      <BreakdownRow label="Student" count={1} total={30} />
    </ul>
  ),
};

export const ToneColored: Story = {
  render: () => (
    <ul style={{ width: 240 }} className="flex flex-col gap-1.5">
      <BreakdownRow label="Missing CM" count={3} total={30} tone="danger" />
      <BreakdownRow label="Missing teacher" count={4} total={30} tone="warn" />
      <BreakdownRow label="Team complete" count={23} total={30} tone="success" />
    </ul>
  ),
};
