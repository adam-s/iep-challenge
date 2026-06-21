import type { Meta, StoryObj } from "@storybook/react";
import { InnerTabs } from "./InnerTabs.js";

const meta: Meta<typeof InnerTabs> = {
  title: "Primitives/InnerTabs",
  component: InnerTabs,
  parameters: { layout: "fullscreen" },
};
export default meta;
type Story = StoryObj<typeof InnerTabs>;

export const ListPageInnerTabs: Story = {
  args: {
    activeId: "table",
    tabs: [
      { id: "table", label: "Table", onClick: () => {} },
      { id: "cards", label: "Cards", onClick: () => {} },
      { id: "activity", label: "Activity", count: 24, onClick: () => {} },
    ],
  },
};

export const DetailPageInnerTabs: Story = {
  args: {
    activeId: "feed",
    tabs: [
      { id: "feed", label: "Feed", href: "?tab=feed" },
      { id: "timeline", label: "Timeline", href: "?tab=timeline" },
      { id: "goals", label: "Goals", href: "?tab=goals", count: 8 },
      { id: "docs", label: "Documents", href: "?tab=docs" },
      { id: "related", label: "Related", href: "?tab=related" },
    ],
  },
};
