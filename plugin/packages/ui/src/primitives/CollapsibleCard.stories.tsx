import type { Meta, StoryObj } from "@storybook/react";
import { CollapsibleCard } from "./CollapsibleCard.js";
import { FacetItem, FacetList } from "./FacetList.js";

const meta: Meta<typeof CollapsibleCard> = {
  title: "Primitives/CollapsibleCard",
  component: CollapsibleCard,
  parameters: { layout: "centered" },
};
export default meta;
type Story = StoryObj<typeof CollapsibleCard>;

export const Open: Story = {
  args: {
    title: "Role",
    defaultOpen: true,
    children: (
      <FacetList>
        <FacetItem label="Case manager" count={4} checked onChange={() => {}} />
        <FacetItem
          label="Family / guardian"
          count={10}
          checked={false}
          onChange={() => {}}
        />
      </FacetList>
    ),
  },
  decorators: [(Story) => <div style={{ width: 256 }}><Story /></div>],
};

export const Collapsed: Story = {
  args: {
    title: "Added",
    defaultOpen: false,
    children: (
      <div style={{ color: "var(--ui-muted)", fontSize: 14 }}>
        Date-range filter lands in the next iter.
      </div>
    ),
  },
  decorators: [(Story) => <div style={{ width: 256 }}><Story /></div>],
};
