/**
 * Storybook preview — every story gets the @plugin/ui design tokens
 * + Tailwind utility classes available.
 *
 * Iter 68. Imports the same CSS the production app loads
 * (tokens.css + tailwind base). Sets default parameters: canvas
 * background uses --ui-canvas; layout is centered for atomic
 * primitives by default (story-level layout="fullscreen" overrides
 * for layout primitives).
 */
import type { Preview } from "@storybook/react";
import "./preview.css";

const preview: Preview = {
  parameters: {
    backgrounds: {
      default: "canvas",
      values: [
        { name: "canvas", value: "var(--ui-canvas)" },
        { name: "surface", value: "var(--ui-surface)" },
        { name: "canvas-soft", value: "var(--ui-canvas-soft)" },
        { name: "sidebar", value: "var(--ui-sidebar-bg)" },
      ],
    },
    layout: "centered",
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
  },
};

export default preview;
