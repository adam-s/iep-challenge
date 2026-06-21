/**
 * @plugin/plugin-__NAME__ — entry point.
 *
 * Replace TODOs with your domain logic. Remove unused contribution
 * categories (apiRefs / extensionPoints / etc.) when you don't need
 * them.
 *
 * Two placeholders are used in this template — both must be
 * rewritten when scaffolding:
 *   __NAME__   — kebab/lowercase plugin id (e.g. "audiences")
 *   __Name__   — PascalCase type prefix (e.g. "Audiences")
 */
import { definePlugin } from "@plugin/core";
import { __Name__Section } from "./schema.js";
import { __NAME__ApiRef, type __Name__Api } from "./apiRefs.js";
import { __NAME__ContributionsExtensionPoint } from "./extensionPoints.js";

export { __NAME__ApiRef, __NAME__ContributionsExtensionPoint };
export type { __Name__Api };
export { __Name__Section } from "./schema.js";
export type { __Name__Item } from "./schema.js";
export type { __Name__Contribution } from "./extensionPoints.js";

export default definePlugin({
  id: "__NAME__",
  version: "0.0.0",
  contributes: {
    sections: {
      __NAME__: __Name__Section,
    },
    apiRefs: [__NAME__ApiRef],
    extensionPoints: [__NAME__ContributionsExtensionPoint],
  },
  activate(ctx) {
    ctx.api.register(__NAME__ApiRef, {
      hello: () => `hello from ${ctx.pluginMetadata.getId()}`,
    });
    ctx.logger.info("__NAME__: activated");
  },
});
