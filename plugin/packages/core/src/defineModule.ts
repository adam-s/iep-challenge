/**
 * `defineModule` — the factory for plugin-extending modules
 * (D-0039 §5).
 *
 * A module is a plugin whose primary purpose is to contribute to
 * an existing host plugin's extension points (e.g. a Markdown
 * formatter contributed to `plugin-templates`'s formatter
 * extension point). Modules can also contribute server actions,
 * components, and extensions — they're plugins under the hood —
 * but the `extends` field documents which host plugin they layer
 * onto.
 *
 * `defineModule(...)` produces the same `Plugin` value
 * `definePlugin(...)` does. The only structural difference is the
 * required `extends: hostPluginId` field on the manifest. Two
 * factories instead of one because the import site documents
 * intent at a glance:
 *
 *   import { definePlugin } from "@plugin/core";   // owns a domain
 *   import { defineModule } from "@plugin/core";   // extends one
 *
 * The naming convention for module ids + npm packages is
 * `<host>-module-<name>` (e.g. `messages-module-markdown`
 * extends `messages`). This puts modules next to their host in any
 * sorted listing and makes the relationship explicit at the call
 * site. See D-0040 for the workspace layout.
 *
 * @example
 *   export default defineModule({
 *     id: "messages-module-markdown",
 *     extends: "messages",
 *     version: "0.0.0",
 *     contributes: {
 *       contributesTo: [templateFormattersExtensionPoint],
 *     },
 *     activate(ctx) {
 *       ctx.extensionPoints.contribute(
 *         templateFormattersExtensionPoint,
 *         { name: "markdown", format: (s) => markdownToHtml(s) },
 *       );
 *     },
 *   });
 */
import { definePlugin } from "./definePlugin.js";
import type { Plugin, PluginManifest } from "./types.js";

export interface ModuleManifest extends Omit<PluginManifest, "extends"> {
  /** The id of the host plugin this module extends. Required. */
  readonly extends: string;
}

export function defineModule(manifest: ModuleManifest): Plugin {
  if (!manifest.extends || typeof manifest.extends !== "string") {
    throw new TypeError(
      "defineModule: `extends` is required and must be a non-empty string " +
        "(the id of the host plugin this module extends).",
    );
  }
  // Convention check (warning-level): a module id should follow the
  // `<host>-module-<name>` pattern so the directory + sorted listing
  // groups it adjacent to its host. Not enforced as an error — the
  // pattern is a guideline; some legacy modules may not match yet.
  // The Tranche F lint rule may upgrade this to an error later.
  return definePlugin({ ...manifest, extends: manifest.extends });
}
