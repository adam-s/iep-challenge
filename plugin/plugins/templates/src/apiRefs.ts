/**
 * apiRefs.ts — type-only seam for sibling-plugin imports.
 *
 * plugin-routing (Tranche 2.4) consumes this to render an event's
 * body for a given (template, audience) pair. plugin-messages will
 * use it too once Tranche 4 lands.
 */
import { createApiRef } from "@plugin/core";

export interface TemplatesApi {
  /**
   * Render a template's body for the given audience. Returns the
   * fallback body (audienceId === "") if no exact match is found.
   * Throws if the template id is unknown.
   *
   * `vars` is the interpolation context — Mustache-style `{{path}}`
   * placeholders are replaced via dotted-path lookup.
   */
  render(args: {
    templateId: string;
    audienceId: string;
    vars: Record<string, unknown>;
  }): string;
  /** List every contributed template id. */
  listIds(): readonly string[];
  /** Preview without throwing — returns null for unknown ids. */
  preview(args: {
    templateId: string;
    audienceId: string;
    vars: Record<string, unknown>;
  }): string | null;
}

export const templatesApiRef = createApiRef<TemplatesApi>({
  id: "plugin.templates",
});
