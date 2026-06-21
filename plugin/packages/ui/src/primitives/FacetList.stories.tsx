import type { Meta, StoryObj } from "@storybook/react";
import { FacetItem, FacetList } from "./FacetList.js";

const meta: Meta<typeof FacetList> = {
  title: "Primitives/FacetList",
  component: FacetList,
  parameters: { layout: "centered" },
};
export default meta;
type Story = StoryObj<typeof FacetList>;

export const RoleFacets: Story = {
  render: () => (
    <div style={{ width: 240 }}>
      <FacetList>
        <FacetItem label="Case manager" count={4} checked onChange={() => {}} />
        <FacetItem
          label="Special-ed teacher"
          count={4}
          checked={false}
          onChange={() => {}}
        />
        <FacetItem
          label="Family / guardian"
          count={10}
          checked={false}
          onChange={() => {}}
        />
        <FacetItem
          label="Administrator"
          count={2}
          checked={false}
          onChange={() => {}}
        />
      </FacetList>
    </div>
  ),
};

export const StatusFacetsWithTone: Story = {
  render: () => (
    <div style={{ width: 240 }}>
      <FacetList>
        <FacetItem
          label="Missing case manager"
          count={3}
          checked={false}
          onChange={() => {}}
          tone="danger"
        />
        <FacetItem
          label="Missing teacher"
          count={4}
          checked={false}
          onChange={() => {}}
          tone="warn"
        />
        <FacetItem
          label="Team complete"
          count={23}
          checked
          onChange={() => {}}
          tone="success"
        />
      </FacetList>
    </div>
  ),
};
