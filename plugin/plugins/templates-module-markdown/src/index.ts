/**
 * @plugin/templates-module-markdown — contributes a Markdown
 * formatter to plugin-templates's templateFormattersExtensionPoint.
 *
 * A "module" in the framework's parlance (D-0039 §5) is a plugin
 * whose primary contribution is an extension-point implementation;
 * it doesn't own its own config section or ApiRef. The naming
 * convention is `<host>-module-<name>` where `<host>` is the id
 * of the plugin whose extension point this module implements.
 * Originally lifted from `apps/messages/src/lib/markdown/render.tsx`;
 * `extends: "templates"` because that's the structural host
 * (the formatter goes through `plugin-templates`'s render
 * pipeline).
 */
import { defineModule } from "@plugin/core";
import { templateFormattersExtensionPoint } from "@plugin/plugin-templates/extensionPoints";
import { markdownToHtml } from "./markdown.js";

export { markdownToHtml };

export default defineModule({
  id: "templates-module-markdown",
  extends: "templates",
  version: "0.0.0",
  contributes: {
    contributesTo: [templateFormattersExtensionPoint],
  },
  activate(ctx) {
    ctx.extensionPoints.contribute(templateFormattersExtensionPoint, {
      name: "markdown",
      format(input) {
        return markdownToHtml(input);
      },
    });
    ctx.logger.info("templates-module-markdown: contributed formatter");
  },
});
