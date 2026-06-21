import type { Meta, StoryObj } from "@storybook/react";
import { KeyValueGrid } from "./KeyValueGrid.js";

const meta: Meta<typeof KeyValueGrid> = {
  title: "Primitives/KeyValueGrid",
  component: KeyValueGrid,
  parameters: { layout: "padded" },
  argTypes: {
    density: { control: "select", options: ["compact", "comfortable"] },
    columns: { control: "select", options: [1, 2] },
  },
};

export default meta;
type Story = StoryObj<typeof KeyValueGrid>;

const STUDENT_ROWS = [
  { label: "Grade", value: "8" },
  { label: "Home language", value: "Spanish" },
  { label: "FIE completed", value: "Dec 28, 2024" },
  { label: "Triennial reeval due", value: "Dec 28, 2027" },
];

export const SingleColumn: Story = {
  args: { rows: STUDENT_ROWS },
  render: (args) => (
    <div style={{ width: 280 }}>
      <KeyValueGrid {...args} />
    </div>
  ),
};

export const TwoColumns: Story = {
  args: { rows: STUDENT_ROWS, columns: 2 },
  render: (args) => (
    <div style={{ width: 520 }}>
      <KeyValueGrid {...args} />
    </div>
  ),
};

export const Comfortable: Story = {
  args: { rows: STUDENT_ROWS, columns: 2, density: "comfortable" },
  render: (args) => (
    <div style={{ width: 520 }}>
      <KeyValueGrid {...args} />
    </div>
  ),
};
