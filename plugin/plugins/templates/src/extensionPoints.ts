/**
 * extensionPoints.ts — formatters contributed by sibling plugins.
 *
 * The default render path is a Mustache-style {{path}} replacement.
 * Plugins (e.g. module-messages-markdown in Tranche 2.3) can
 * contribute additional post-processing — Markdown → HTML, date
 * formatting, person-name lookup — by registering a formatter that
 * runs AFTER the variable substitution.
 *
 * Formatters run in registration order; the output of each becomes
 * the input of the next.
 */
import { createExtensionPoint } from "@plugin/core";

export interface TemplateFormatter {
  /** Stable id for the formatter (used for ordering hints + audit). */
  readonly name: string;
  /** Transform the rendered string. */
  format(input: string, ctx: { audienceId: string; templateId: string }): string;
}

export const templateFormattersExtensionPoint = createExtensionPoint<TemplateFormatter>({
  id: "plugin.templates.formatters",
});
