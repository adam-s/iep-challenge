/**
 * ESLint rule: ban cross-plugin imports outside the typed seam.
 *
 * Inside `plugins/<X>/src/**`, a file may import another plugin's
 * package ONLY via `/apiRefs` or `/extensionPoints` (D-0030,
 * D-0035, D-0036). Any other `@plugin/plugin-*` or
 * `@plugin/<host>-module-*` import is a boundary violation — it
 * couples two plugins to each other's internals and creates a
 * cycle hazard.
 *
 * Belt-and-suspenders with `__tests__/boundary.test.ts`, which
 * walks every plugin file at test time. The boundary test runs at
 * CI; this rule fires in editor + at lint time so violations
 * surface immediately on save.
 *
 * Examples:
 *   // plugins/audiences/src/index.ts
 *   import { messagesApiRef } from "@plugin/plugin-messages/apiRefs";        // OK — seam
 *   import { audienceResolversExtensionPoint }
 *     from "@plugin/plugin-audiences/extensionPoints";                        // OK — same-plugin EP
 *   import { getMessagesStore } from "@plugin/plugin-messages";              // ERROR — bare cross-plugin
 *   import { something } from "@plugin/plugin-messages/components";           // ERROR — non-seam subpath
 */

const PLUGIN_SCOPE_RE = /^@plugin\/(plugin-[^/]+|[^/]+-module-[^/]+)(?:\/(.+))?$/;
const ALLOWED_SUBPATHS = new Set(["apiRefs", "extensionPoints"]);

export default {
  meta: {
    type: "problem",
    docs: {
      description:
        "Cross-plugin imports outside plugins/<X>/src/apiRefs.ts or extensionPoints.ts are banned.",
    },
    schema: [],
    messages: {
      bareImport:
        'Cross-plugin imports must use "@plugin/{{name}}/apiRefs" or "@plugin/{{name}}/extensionPoints". Bare "{{spec}}" creates a runtime cycle hazard.',
      badSubpath:
        'Cross-plugin imports must use "/apiRefs" or "/extensionPoints" subpath. "{{spec}}" violates the boundary rule (D-0030, D-0036).',
    },
  },
  create(context) {
    return {
      ImportDeclaration(node) {
        const spec = node.source.value;
        if (typeof spec !== "string") return;
        const m = PLUGIN_SCOPE_RE.exec(spec);
        if (m === null) return;
        const pkgName = m[1];
        const subpath = m[2];
        if (subpath === undefined) {
          context.report({
            node,
            messageId: "bareImport",
            data: { name: pkgName, spec },
          });
          return;
        }
        if (!ALLOWED_SUBPATHS.has(subpath)) {
          context.report({
            node,
            messageId: "badSubpath",
            data: { name: pkgName, spec },
          });
        }
      },
    };
  },
};
