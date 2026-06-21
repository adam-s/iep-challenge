import type { Meta, StoryObj } from "@storybook/react";
import { Badge } from "./Badge.js";
import { Button } from "./Button.js";
import { CollapsibleCard } from "./CollapsibleCard.js";
import { DetailWorkspace } from "./DetailWorkspace.js";
import { FieldList } from "./FieldList.js";
import { WidgetCard } from "./WidgetCard.js";
import { WidgetStatRow } from "./WidgetStatRow.js";
import type { Stage } from "./StageProgress.js";

const IEP_STAGES: readonly Stage[] = [
  { id: "referral", label: "Referral", status: "complete" },
  { id: "consent", label: "Eval consent", status: "complete" },
  { id: "evaluation", label: "Evaluation", status: "active" },
  { id: "drafting", label: "Drafting IEP", status: "upcoming" },
  { id: "review", label: "Annual review", status: "upcoming" },
];

const meta: Meta<typeof DetailWorkspace> = {
  title: "Templates/DetailWorkspace",
  component: DetailWorkspace,
  parameters: { layout: "fullscreen" },
};
export default meta;
type Story = StoryObj<typeof DetailWorkspace>;

export const FullCaseDetail: Story = {
  args: {
    recordTabs: {
      recordKindLabel: "Cases",
      tabs: [
        { id: "a", label: "Annie Kowalski", active: true, closable: true },
        { id: "b", label: "Yuki Sandoval", active: false, closable: true },
      ],
    },
    titleBar: {
      icon: "📋",
      title: "Annie Kowalski",
      meta: (
        <>
          <span>IEP case · Student s1 · Grade 3 · English</span>
          <Badge tone="success" appearance="subtle" size="md">
            Team complete
          </Badge>
        </>
      ),
      actions: (
        <>
          <Button variant="outline" size="sm">
            + Follow
          </Button>
          <Button variant="solid" size="sm">
            Send PWN
          </Button>
        </>
      ),
    },
    stages: { stages: IEP_STAGES },
    innerTabs: {
      activeId: "feed",
      tabs: [
        { id: "feed", label: "Feed", onClick: () => {} },
        { id: "timeline", label: "Timeline", onClick: () => {} },
        { id: "goals", label: "Goals", onClick: () => {} },
      ],
    },
    left: (
      <CollapsibleCard title="Student detail" defaultOpen>
        <FieldList
          items={[
            { label: "Student ID", value: "s1" },
            { label: "Date of birth", value: "2017-09-14 · 8 years" },
            { label: "Grade", value: "Grade 3" },
            { label: "Home language", value: "English" },
          ]}
          density="compact"
        />
      </CollapsibleCard>
    ),
    center: (
      <div
        style={{ padding: 24, color: "var(--ui-muted)", textAlign: "center" }}
      >
        ActivityFeed would render here.
      </div>
    ),
    right: (
      <WidgetCard
        title="Milestones"
        subtitle="1 meeting · 0 finalized"
      >
        <ul className="flex flex-col gap-2">
          <WidgetStatRow label="Notice due" value="7 days" />
          <WidgetStatRow label="Eval deadline" value="60 days" />
        </ul>
      </WidgetCard>
    ),
  },
};

export const NoStages: Story = {
  args: {
    titleBar: {
      icon: "💬",
      title: "Prior Written Notice — Marco R.",
      meta: <span>3 messages · 2 participants</span>,
    },
    innerTabs: {
      activeId: "thread",
      tabs: [
        { id: "thread", label: "Thread", onClick: () => {} },
        { id: "participants", label: "Participants", count: 2 },
      ],
    },
    center: (
      <div
        style={{ padding: 24, color: "var(--ui-muted)", textAlign: "center" }}
      >
        Message stack renders here.
      </div>
    ),
  },
};
