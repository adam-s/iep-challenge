import type { Meta, StoryObj } from "@storybook/react";
import { Card } from "./Card.js";

const meta: Meta<typeof Card> = {
  title: "Primitives/Card",
  component: Card,
  parameters: { layout: "centered" },
};

export default meta;
type Story = StoryObj<typeof Card>;

export const Default: Story = {
  render: () => (
    <Card style={{ width: 320 }} className="p-4">
      <div className="font-medium" style={{ color: "var(--ui-ink)" }}>
        A card.
      </div>
      <div
        className="mt-1"
        style={{
          color: "var(--ui-muted)",
          fontSize: "var(--ui-text-meta)",
        }}
      >
        Cards group related content with a hairline border + subtle
        depth. They're the basic surface primitive.
      </div>
    </Card>
  ),
};

export const Hoverable: Story = {
  render: () => (
    <Card
      hoverable
      style={{ width: 320, cursor: "pointer" }}
      className="p-4"
    >
      <div className="font-medium" style={{ color: "var(--ui-ink)" }}>
        Hover me.
      </div>
      <div
        className="mt-1"
        style={{
          color: "var(--ui-muted)",
          fontSize: "var(--ui-text-meta)",
        }}
      >
        Hoverable cards get a soft canvas-soft background on hover.
      </div>
    </Card>
  ),
};

export const AsListItem: Story = {
  render: () => (
    <ul style={{ display: "flex", flexDirection: "column", gap: 8, width: 320 }}>
      <Card as="li" className="p-3">First item</Card>
      <Card as="li" className="p-3">Second item</Card>
      <Card as="li" className="p-3">Third item</Card>
    </ul>
  ),
};
