/**
 * @plugin/plugin-templates — per-audience body strings, rendered
 * with Mustache-style {{path}} interpolation.
 *
 * Contributes:
 *   - `templates` config section (Template[] with id + per-audience
 *     bodies)
 *   - templatesApiRef → TemplatesApi
 *   - templateFormattersExtensionPoint for post-substitution
 *     transforms (Markdown → HTML, date formatting, etc.)
 *
 * Lifts from apps/messages/config/templates.yml + the messages
 * app's markdown/render module. The default render path is plain
 * interpolation; formatters run after.
 */
import { definePlugin } from "@plugin/core";
import { NavItemBlueprint } from "@plugin/ui";
import { FileText } from "lucide-react";
import { Templates, type Template } from "./schema.js";
import { templatesApiRef } from "./apiRefs.js";
import {
  templateFormattersExtensionPoint,
  type TemplateFormatter,
} from "./extensionPoints.js";
import { interpolate } from "./render.js";

export { templatesApiRef, templateFormattersExtensionPoint };
export type { TemplatesApi } from "./apiRefs.js";
export type { TemplateFormatter } from "./extensionPoints.js";
export { Template, Templates, TemplateBody } from "./schema.js";
export { interpolate } from "./render.js";

const FALLBACK_AUDIENCE = "";

function findBody(
  template: Template,
  audienceId: string,
): string | undefined {
  const exact = template.bodies.find((b) => b.audienceId === audienceId);
  if (exact !== undefined) return exact.body;
  const fallback = template.bodies.find((b) => b.audienceId === FALLBACK_AUDIENCE);
  return fallback?.body;
}

export default definePlugin({
  id: "templates",
  version: "0.0.0",
  contributes: {
    sections: {
      templates: Templates,
    },
    apiRefs: [templatesApiRef],
    extensionPoints: [templateFormattersExtensionPoint],
    extensions: [
      NavItemBlueprint.create({
        name: "templates",
        href: "/admin/templates",
        label: "Templates",
        section: "Config",
        order: 30,
        icon: FileText,
      }),
    ],
  },
  activate(ctx) {
    const merged = ctx.config.get<readonly Template[]>("templates");
    const templates: readonly Template[] = Array.isArray(merged) ? merged : [];
    const byId = new Map<string, Template>(
      templates.map((t) => [t.id, t] as const),
    );
    // Per D-0014, contributesTo doesn't create an activation-order
    // edge, so reading the formatter set at activate-time may see a
    // partial set. Lazy-read at render-time instead: by the time a
    // server action triggers render(), every plugin has activated.
    function renderOrNull(args: {
      templateId: string;
      audienceId: string;
      vars: Record<string, unknown>;
    }): string | null {
      const template = byId.get(args.templateId);
      if (template === undefined) return null;
      const body = findBody(template, args.audienceId);
      if (body === undefined) return null;
      let rendered = interpolate(body, args.vars);
      const formatters: readonly TemplateFormatter[] =
        ctx.extensionPoints.consume(templateFormattersExtensionPoint);
      for (const f of formatters) {
        rendered = f.format(rendered, {
          audienceId: args.audienceId,
          templateId: args.templateId,
        });
      }
      return rendered;
    }

    ctx.api.register(templatesApiRef, {
      render(args) {
        const out = renderOrNull(args);
        if (out === null) {
          throw new Error(
            `templates.render: unknown template "${args.templateId}" (known: ${[...byId.keys()].join(", ")})`,
          );
        }
        return out;
      },
      preview(args) {
        return renderOrNull(args);
      },
      listIds() {
        return [...byId.keys()];
      },
    });

    ctx.logger.info(
      `templates: activated with ${String(templates.length)} template(s)`,
    );
  },
});
