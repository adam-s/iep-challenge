import type { Meta, StoryObj } from "@storybook/react";
import { DetailLayout } from "./DetailLayout.js";
import { SectionStack } from "./SectionStack.js";
import { PageHeader } from "../PageHeader.js";
import { SectionHeader } from "../primitives/SectionHeader.js";
import { Avatar } from "../primitives/Avatar.js";

const meta: Meta<typeof DetailLayout> = {
  title: "Layouts/DetailLayout",
  component: DetailLayout,
  parameters: { layout: "fullscreen" },
  argTypes: {
    padding: { control: "select", options: ["page", "drawer", "none"] },
  },
};

export default meta;
type Story = StoryObj<typeof DetailLayout>;

export const StudentPage: Story = {
  args: { padding: "page" },
  render: (args) => (
    <DetailLayout
      {...args}
      header={
        <PageHeader
          breadcrumb={<a href="#" style={{ color: "var(--ui-muted)" }}>← Students</a>}
          leading={<Avatar name="Zara Brooks" seed="s30" size={40} />}
          title="Zara Brooks"
          description="Grade 8 · Home language: English · FIE completed Dec 28, 2024"
        />
      }
    >
      <SectionStack level="section">
        <section>
          <SectionStack level="related">
            <SectionHeader label="Journey" />
            <div
              style={{
                padding: 16,
                background: "var(--ui-canvas-soft)",
                borderRadius: 6,
                color: "var(--ui-muted)",
              }}
            >
              (Journey timeline would render here)
            </div>
          </SectionStack>
        </section>
      </SectionStack>
    </DetailLayout>
  ),
};

export const WithFooter: Story = {
  args: { padding: "page" },
  render: (args) => (
    <DetailLayout
      {...args}
      header={<PageHeader title="Detail with sticky footer" />}
      footer={
        <button
          type="button"
          style={{
            background: "var(--ui-accent)",
            color: "var(--ui-surface)",
            border: "none",
            padding: "10px 16px",
            borderRadius: 6,
            fontSize: 14,
            fontWeight: 500,
            cursor: "pointer",
            width: "100%",
          }}
        >
          Open meeting →
        </button>
      }
    >
      <p style={{ color: "var(--ui-ink)" }}>
        DetailLayout supports an optional sticky footer slot for
        primary CTAs (drawer "Open meeting", page-level "Save", etc.).
      </p>
    </DetailLayout>
  ),
};

export const DrawerPadding: Story = {
  args: { padding: "drawer" },
  render: (args) => (
    <DetailLayout
      {...args}
      header={
        <div>
          <h2
            style={{
              fontSize: 16,
              fontWeight: 600,
              color: "var(--ui-ink)",
              margin: 0,
            }}
          >
            Drawer body
          </h2>
        </div>
      }
    >
      <p style={{ color: "var(--ui-ink)" }}>
        padding="drawer" uses tighter horizontal gutters
        (--ui-space-4) for drawer body contexts.
      </p>
    </DetailLayout>
  ),
};
