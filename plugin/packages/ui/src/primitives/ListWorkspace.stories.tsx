import type { Meta, StoryObj } from "@storybook/react";
import { BreakdownRow } from "./BreakdownRow.js";
import { Button } from "./Button.js";
import { CollapsibleCard } from "./CollapsibleCard.js";
import { FacetItem, FacetList } from "./FacetList.js";
import { ListWorkspace } from "./ListWorkspace.js";
import { WidgetCard } from "./WidgetCard.js";
import { WidgetStatRow } from "./WidgetStatRow.js";

const meta: Meta<typeof ListWorkspace> = {
  title: "Templates/ListWorkspace",
  component: ListWorkspace,
  parameters: { layout: "fullscreen" },
};
export default meta;
type Story = StoryObj<typeof ListWorkspace>;

export const FullList: Story = {
  args: {
    views: {
      tabs: [
        { id: "all", label: "All students", active: true, onClick: () => {} },
        { id: "cm", label: "Missing CM", active: false, onClick: () => {} },
      ],
      newViewLabel: "+ View",
    },
    titleBar: {
      icon: "🎓",
      title: "Students",
      meta: <span>30 in system across 11 grades · 9 languages</span>,
      actions: (
        <>
          <Button variant="outline" size="sm">
            Export
          </Button>
          <Button variant="solid" size="sm">
            + Add student
          </Button>
        </>
      ),
    },
    innerTabs: {
      activeId: "table",
      tabs: [
        { id: "table", label: "Table", onClick: () => {} },
        { id: "by_grade", label: "By grade", onClick: () => {} },
        { id: "activity", label: "Activity", onClick: () => {} },
      ],
    },
    left: (
      <>
        <CollapsibleCard title="Status" defaultOpen>
          <FacetList>
            <FacetItem
              label="Team complete"
              count={23}
              checked
              onChange={() => {}}
              tone="success"
            />
            <FacetItem
              label="Missing CM"
              count={3}
              checked={false}
              onChange={() => {}}
              tone="danger"
            />
          </FacetList>
        </CollapsibleCard>
      </>
    ),
    center: (
      <div
        style={{ padding: 24, color: "var(--ui-muted)", textAlign: "center" }}
      >
        DataTable would render here in real usage.
      </div>
    ),
    right: (
      <>
        <WidgetCard title="Roster stats">
          <ul className="flex flex-col gap-2">
            <WidgetStatRow label="Students" value="30" />
            <WidgetStatRow label="Filtered" value="23" />
          </ul>
        </WidgetCard>
        <WidgetCard title="Status breakdown">
          <ul className="flex flex-col gap-1.5">
            <BreakdownRow label="Team complete" count={23} total={30} tone="success" />
            <BreakdownRow label="Missing CM" count={3} total={30} tone="danger" />
          </ul>
        </WidgetCard>
      </>
    ),
  },
};

export const RawCenterVariant: Story = {
  args: {
    titleBar: {
      icon: "📅",
      title: "Meetings",
      meta: <span>11 meetings · Casey Liu's caseload</span>,
    },
    centerVariant: "raw",
    center: (
      <div
        className="rounded-md border p-4"
        style={{
          background: "var(--ui-surface)",
          borderColor: "var(--ui-hairline)",
          color: "var(--ui-muted)",
        }}
      >
        Each row is its own card; centerVariant="raw" avoids the
        nested-card anti-pattern.
      </div>
    ),
  },
};
