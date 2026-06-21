/**
 * extensionPoints.ts — type-only seam for sibling-plugin contributions.
 *
 * Other plugins MAY import from
 * `@plugin/plugin-audiences/extensionPoints`. Anything else in src/ is
 * private per the boundary rule.
 *
 * Audience-resolver contributions let other plugins teach this plugin
 * how to expand a predicate `kind` into a concrete list of recipients
 * (e.g. plugin-students contributes a resolver for `by_grade`).
 */
import { createExtensionPoint } from "@plugin/core";

export interface AudienceResolver {
  /** Predicate kind this resolver handles (matches `predicate.kind`). */
  kind: string;
  /** Expand into a recipient identifier list. */
  resolve(parameter: string | undefined): readonly string[];
}

export const audienceResolversExtensionPoint =
  createExtensionPoint<AudienceResolver>({
    id: "plugin.audiences.resolvers",
  });
