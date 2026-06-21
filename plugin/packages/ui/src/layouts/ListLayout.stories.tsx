import type { Meta, StoryObj } from "@storybook/react";
import { ListLayout } from "./ListLayout.js";
import { SectionStack } from "./SectionStack.js";
import { PageHeader } from "../PageHeader.js";
import { SectionHeader } from "../primitives/SectionHeader.js";
import { ItemRow } from "../primitives/ItemRow.js";
import { Badge } from "../primitives/Badge.js";
import { EmptyState } from "../primitives/EmptyState.js";

const meta: Meta<typeof ListLayout> = {
  title: "Layouts/ListLayout",
  component: ListLayout,
  parameters: { layout: "fullscreen" },
};

export default meta;
type Story = StoryObj<typeof ListLayout>;

export const MeetingsList: Story = {
  render: () => (
    <ListLayout
      header={
        <PageHeader
          title="Meetings"
          description="Your caseload — meetings whose student you case-manage"
        />
      }
    >
      <SectionStack level="section">
        <section>
          <SectionStack level="related">
            <SectionHeader label="This week" count={3} />
            <SectionStack level="tight" as="ul">
              <ItemRow
                as="li"
                variant="card"
                primary="Zara Brooks"
                secondary="Scheduled 5/24/2026"
                trailing={<Badge variant="accent">Convene · in 1d</Badge>}
              />
              <ItemRow
                as="li"
                variant="card"
                primary="Esha Hernandez"
                secondary="Scheduled 5/21/2026"
                trailing={<Badge variant="danger">Notice overdue</Badge>}
              />
              <ItemRow
                as="li"
                variant="card"
                primary="Annie Kowalski"
                secondary="Scheduled 5/23/2026"
                trailing={<Badge variant="accent">Adjourn meeting</Badge>}
              />
            </SectionStack>
          </SectionStack>
        </section>
        <section>
          <SectionStack level="related">
            <SectionHeader label="Finalized" count={1} />
            <SectionStack level="tight" as="ul">
              <ItemRow
                as="li"
                variant="card"
                primary="Lila Chen"
                secondary="Finalized 5/9/2026"
                trailing={<Badge variant="good">Finalized · 12d ago</Badge>}
              />
            </SectionStack>
          </SectionStack>
        </section>
      </SectionStack>
    </ListLayout>
  ),
};

export const WithToolbar: Story = {
  render: () => (
    <ListLayout
      header={<PageHeader title="Students" description="Your caseload" />}
      toolbar={
        <div
          style={{
            display: "inline-flex",
            border: "1px solid var(--ui-hairline)",
            borderRadius: 6,
          }}
        >
          <button
            type="button"
            style={{
              padding: "6px 12px",
              background: "var(--ui-canvas-soft-2)",
              color: "var(--ui-ink)",
              border: "none",
              borderRight: "1px solid var(--ui-hairline)",
              fontSize: 12,
              cursor: "pointer",
            }}
          >
            Cards
          </button>
          <button
            type="button"
            style={{
              padding: "6px 12px",
              background: "var(--ui-surface)",
              color: "var(--ui-muted)",
              border: "none",
              fontSize: 12,
              cursor: "pointer",
            }}
          >
            Table
          </button>
        </div>
      }
    >
      <p style={{ color: "var(--ui-ink)" }}>(Student cards would render here)</p>
    </ListLayout>
  ),
};

export const EmptyVariant: Story = {
  render: () => (
    <ListLayout
      header={<PageHeader title="Inbox" description="Your messages" />}
      empty={<EmptyState>No threads yet. Hit /api/messages/seed in dev.</EmptyState>}
    >
      <></>
    </ListLayout>
  ),
};
