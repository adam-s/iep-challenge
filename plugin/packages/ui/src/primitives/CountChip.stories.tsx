import type { Meta, StoryObj } from "@storybook/react";
import { CountChip } from "./CountChip.js";

const meta: Meta<typeof CountChip> = {
  title: "Atoms/CountChip",
  component: CountChip,
  parameters: { layout: "padded" },
};
export default meta;
type Story = StoryObj<typeof CountChip>;

export const Bare: Story = { args: { value: 42 } };
export const WithSeparator: Story = { args: { value: 3, separator: true } };
export const Accent: Story = { args: { value: 12, tone: "accent" } };
