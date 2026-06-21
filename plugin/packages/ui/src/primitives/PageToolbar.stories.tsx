import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import {
  DensityToggle,
  PageToolbar,
  type DensityValue,
} from "./PageToolbar.js";

const meta: Meta<typeof PageToolbar> = {
  title: "Primitives/PageToolbar",
  component: PageToolbar,
  parameters: { layout: "fullscreen" },
};
export default meta;
type Story = StoryObj<typeof PageToolbar>;

export const SearchOnly: Story = {
  render: () => {
    const [q, setQ] = useState("");
    return (
      <PageToolbar
        searchValue={q}
        onSearchChange={setQ}
        searchPlaceholder="Search staff by name, role, ID…"
      />
    );
  },
};

export const WithFiltersAndDensity: Story = {
  render: () => {
    const [q, setQ] = useState("");
    const [d, setD] = useState<DensityValue>("regular");
    return (
      <PageToolbar
        searchValue={q}
        onSearchChange={setQ}
        searchPlaceholder="Search students…"
        filterChips={[
          { id: "missing-cm", label: "Missing CM", active: true, onClick: () => {} },
          { id: "missing-t", label: "Missing teacher", active: false, onClick: () => {} },
          { id: "grade-3", label: "Grade 3", active: true, onClick: () => {} },
        ]}
        densityToggle={<DensityToggle value={d} onChange={setD} />}
      />
    );
  },
};

export const DensityToggleAlone: StoryObj<typeof DensityToggle> = {
  render: () => {
    const [d, setD] = useState<DensityValue>("regular");
    return <DensityToggle value={d} onChange={setD} />;
  },
};
