import type { Meta, StoryObj } from "@storybook/react";
import { Avatar } from "./Avatar.js";
import { Badge } from "./Badge.js";
import { Button } from "./Button.js";
import { DataTable, type DataTableColumn } from "./DataTable.js";

interface Person {
  readonly id: string;
  readonly name: string;
  readonly role: string;
  readonly grade: number | null;
}

const ROWS: readonly Person[] = [
  { id: "p1", name: "Casey Liu", role: "Case manager", grade: null },
  { id: "p2", name: "Sam Davies", role: "Special-ed teacher", grade: null },
  { id: "p3", name: "Aisha Williams", role: "Gen-ed teacher", grade: null },
  { id: "p4", name: "Pat Rivera", role: "Family / guardian", grade: null },
  { id: "p5", name: "Annie Kowalski", role: "Student", grade: 3 },
];

const COLUMNS: DataTableColumn<Person>[] = [
  {
    id: "name",
    header: "Name",
    sortValue: (p) => p.name,
    minWidth: 200,
    cell: (p) => (
      <div className="flex items-center gap-2 min-w-0">
        <Avatar name={p.name} size="sm" />
        <span style={{ color: "var(--ui-ink)" }}>{p.name}</span>
      </div>
    ),
  },
  {
    id: "role",
    header: "Role",
    sortValue: (p) => p.role,
    width: 200,
    cell: (p) => (
      <Badge tone="accent" appearance="subtle" size="md">
        {p.role}
      </Badge>
    ),
  },
  {
    id: "grade",
    header: "Grade",
    align: "right",
    numeric: true,
    sortValue: (p) => p.grade,
    width: 80,
    cell: (p) => p.grade,
  },
];

const meta: Meta<typeof DataTable<Person>> = {
  title: "Primitives/DataTable",
  component: DataTable,
  parameters: { layout: "fullscreen" },
};
export default meta;
type Story = StoryObj<typeof DataTable<Person>>;

export const Regular: Story = {
  args: {
    columns: COLUMNS,
    rows: ROWS,
    rowKey: (p: Person) => p.id,
    initialSort: { columnId: "name", direction: "asc" },
  },
};

export const Compact: Story = {
  args: { ...Regular.args, density: "compact" },
};

export const Relaxed: Story = {
  args: { ...Regular.args, density: "relaxed" },
};

export const WithBulkActions: Story = {
  args: {
    ...Regular.args,
    bulkActions: (keys, clear) => (
      <>
        <span style={{ color: "var(--ui-muted)" }}>
          {keys.length} selected
        </span>
        <Button variant="outline" size="sm" onClick={clear}>
          Clear
        </Button>
      </>
    ),
  },
};

export const Empty: Story = {
  args: {
    ...Regular.args,
    rows: [],
    empty: (
      <div
        style={{ color: "var(--ui-muted)", padding: 24, textAlign: "center" }}
      >
        No rows match. Try clearing filters.
      </div>
    ),
  },
};
