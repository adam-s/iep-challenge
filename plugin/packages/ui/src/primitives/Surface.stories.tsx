import type { Meta, StoryObj } from "@storybook/react";
import { Surface } from "./Surface.js";

const meta: Meta<typeof Surface> = {
  title: "Containers/Surface",
  component: Surface,
  parameters: { layout: "padded" },
};
export default meta;
type Story = StoryObj<typeof Surface>;

export const Card: Story = {
  args: { padding: "md", children: "Default bordered card." },
};
export const Raised: Story = {
  args: {
    variant: "raised",
    padding: "lg",
    children: "Raised surface with subtle shadow.",
  },
};
export const Flat: Story = {
  args: {
    variant: "flat",
    padding: "md",
    children: "Flat canvas-soft surface (no border).",
  },
};
