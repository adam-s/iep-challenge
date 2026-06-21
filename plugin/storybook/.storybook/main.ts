/**
 * Storybook main config — plugin/storybook.
 *
 * Iter 68. Discovers stories by file convention (no manifest coupling):
 *   - packages/ui/src/**\/\*.stories.tsx (framework primitives)
 *   - plugins/* /src/**\/\*.stories.tsx (domain composers)
 *   - storybook/stories/**\/\*.{ts,tsx,mdx} (orphan stories that don't
 *     live next to a component, e.g. token catalogs)
 *
 * Plugin-aware by file convention, not by manifest. Adding a new
 * plugin → its stories appear automatically the next time storybook
 * boots. Removing a plugin → its stories disappear. The storybook
 * build never imports a plugin's runtime; it just renders the
 * components.
 */
import type { StorybookConfig } from "@storybook/react-vite";

const config: StorybookConfig = {
  stories: [
    "../../packages/ui/src/**/*.stories.@(ts|tsx|mdx)",
    "../../plugins/*/src/**/*.stories.@(ts|tsx|mdx)",
    "../stories/**/*.stories.@(ts|tsx|mdx)",
    "../stories/**/*.mdx",
  ],
  addons: ["@storybook/addon-essentials", "@storybook/addon-themes"],
  framework: {
    name: "@storybook/react-vite",
    options: {},
  },
  typescript: {
    check: false,
  },
};

export default config;
