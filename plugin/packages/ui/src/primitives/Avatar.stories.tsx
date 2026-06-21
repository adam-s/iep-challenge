import type { Meta, StoryObj } from "@storybook/react";
import { Avatar } from "./Avatar.js";

const meta: Meta<typeof Avatar> = {
  title: "Primitives/Avatar",
  component: Avatar,
  parameters: { layout: "centered" },
  argTypes: {
    size: { control: "select", options: [24, 28, 36, 40] },
  },
};

export default meta;
type Story = StoryObj<typeof Avatar>;

export const Default: Story = {
  args: { name: "Casey Liu", size: 36 },
};

export const Small: Story = {
  args: { name: "Casey Liu", size: 24 },
};

export const Large: Story = {
  args: { name: "Casey Liu", size: 40 },
};

export const SeededFromId: Story = {
  args: { name: "Casey Liu", seed: "cm1", size: 40 },
};

export const PaletteSweep: Story = {
  render: () => (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 12, maxWidth: 480 }}>
      {[
        "Pat Rivera",
        "Casey Liu",
        "Avery Singh",
        "Marcus Chen",
        "Tia Brooks",
        "Annie Kowalski",
        "Esha Hernandez",
        "Maya Patel",
        "Zara Brooks",
        "Sam Davies",
      ].map((name) => (
        <Avatar key={name} name={name} size={36} />
      ))}
    </div>
  ),
};
