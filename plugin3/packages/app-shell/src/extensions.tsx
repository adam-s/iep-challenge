/**
 * The shell, wired as extension overrides. These carry the ids
 * `app/layout` and `app/nav`, so passing them to `createApp({ extensions })`
 * replaces the framework's plain built-in chrome (last-wins) while keeping
 * the exact input contract pages rely on (`app/layout:content`,
 * `app/nav:items`). Swapping chrome is a wiring change, not a fork.
 */
import { createElement } from "react";
import {
  coreExtensionData,
  createExtension,
  createExtensionInput,
  type NavItemData,
} from "@keystone/frontend-plugin-api";
import { ShellLayout, Sidebar } from "./AppShell.js";

const shellNavExtension = createExtension({
  name: "nav",
  attachTo: { id: "app/layout", input: "nav" },
  inputs: {
    items: createExtensionInput([coreExtensionData.navItem]),
  },
  output: [coreExtensionData.reactElement],
  factory(ctx) {
    const items = ctx.inputs.items
      .map((c) => c.get(coreExtensionData.navItem))
      .filter((x): x is NavItemData => x !== undefined);
    return [coreExtensionData.reactElement.with(createElement(Sidebar, { items }))];
  },
});

const shellLayoutExtension = createExtension({
  name: "layout",
  attachTo: { id: "root", input: "app" },
  inputs: {
    nav: createExtensionInput([coreExtensionData.reactElement], { singleton: true, optional: true }),
    content: createExtensionInput([coreExtensionData.reactElement], { singleton: true }),
  },
  output: [coreExtensionData.reactElement],
  factory(ctx) {
    const nav = ctx.inputs.nav?.get(coreExtensionData.reactElement) ?? null;
    const content = ctx.inputs.content?.get(coreExtensionData.reactElement);
    if (content === undefined) throw new Error("app-shell: required content input was empty");
    return [coreExtensionData.reactElement.with(createElement(ShellLayout, { nav, content }))];
  },
});

/** Pass to `createApp({ extensions: appShellExtensions })` to install the dashboard chrome. */
export const appShellExtensions = [shellLayoutExtension, shellNavExtension];
