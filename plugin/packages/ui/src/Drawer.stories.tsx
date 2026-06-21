import type { Meta, StoryObj } from "@storybook/react";
import { useState, type ReactNode } from "react";
import { Drawer } from "./Drawer.js";

const meta: Meta<typeof Drawer> = {
  title: "Primitives/Drawer",
  component: Drawer,
  parameters: { layout: "fullscreen" },
};

export default meta;
type Story = StoryObj<typeof Drawer>;

/**
 * Drawer is a controlled component — the caller owns open state.
 * Stories use a small stateful wrapper so the "Open drawer" button
 * + close interactions work in the storybook iframe.
 */
function DrawerDemo({
  header,
  body,
  footer,
  side,
  width,
}: {
  header: ReactNode;
  body: ReactNode;
  footer?: ReactNode;
  side?: "left" | "right";
  width?: "sm" | "md" | "lg" | "xl";
}): ReactNode {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ padding: 40, minHeight: 600 }}>
      <button
        type="button"
        onClick={() => setOpen(true)}
        style={{
          background: "var(--ui-accent)",
          color: "var(--ui-surface)",
          border: "none",
          padding: "10px 18px",
          borderRadius: 6,
          fontSize: 14,
          fontWeight: 500,
          cursor: "pointer",
        }}
      >
        Open drawer
      </button>
      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        ariaLabel="Demo"
        header={header}
        {...(footer !== undefined ? { footer } : {})}
        {...(side !== undefined ? { side } : {})}
        {...(width !== undefined ? { width } : {})}
      >
        {body}
      </Drawer>
    </div>
  );
}

export const SimpleRight: Story = {
  render: () => (
    <DrawerDemo
      header={<h2 style={{ margin: 0, fontSize: 16, color: "var(--ui-ink)" }}>Drawer header</h2>}
      body={
        <p style={{ color: "var(--ui-ink)" }}>
          The drawer slides in from the right. Click the backdrop,
          press Escape, or click the X to close.
        </p>
      }
    />
  ),
};

export const WithFooter: Story = {
  render: () => (
    <DrawerDemo
      header={<h2 style={{ margin: 0, fontSize: 16, color: "var(--ui-ink)" }}>Confirm action</h2>}
      body={
        <p style={{ color: "var(--ui-ink)" }}>
          The sticky footer slot holds the primary CTA. Body content
          stays in the scrollable middle.
        </p>
      }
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
          Confirm →
        </button>
      }
    />
  ),
};

export const LeftSide: Story = {
  render: () => (
    <DrawerDemo
      side="left"
      header={<h2 style={{ margin: 0, fontSize: 16, color: "var(--ui-ink)" }}>From the left</h2>}
      body={
        <p style={{ color: "var(--ui-ink)" }}>
          side="left" slides in from the left edge. Same animation,
          mirrored.
        </p>
      }
    />
  ),
};

export const WideDrawer: Story = {
  render: () => (
    <DrawerDemo
      width="lg"
      header={<h2 style={{ margin: 0, fontSize: 16, color: "var(--ui-ink)" }}>Wider drawer</h2>}
      body={
        <p style={{ color: "var(--ui-ink)" }}>
          width="lg" gives 32rem instead of the default 28rem.
          Other options: sm / md / lg / xl.
        </p>
      }
    />
  ),
};
