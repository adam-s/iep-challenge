/**
 * @plugin/plugin-personas — per-persona-kind label + affordances.
 *
 * Contributes:
 *   - `personas` config section (list of Persona records)
 *   - personasApiRef → PersonasApi (getLabel, getAffordances, listIds)
 *
 * Lifts from apps/messages/config/personas.yml. The shape change
 * (camelCase fields vs snake_case in source YAML) lands at Tranche 4
 * cutover; this plugin uses framework-native camelCase here.
 */
import { definePlugin } from "@plugin/core";
import { NavItemBlueprint } from "@plugin/ui";
import { UserCog } from "lucide-react";
import { Personas, type Persona } from "./schema.js";
import { personasApiRef } from "./apiRefs.js";

export { personasApiRef };
export type { PersonasApi, PersonaAffordances } from "./apiRefs.js";
export { Persona, Personas } from "./schema.js";

export default definePlugin({
  id: "personas",
  version: "0.0.0",
  contributes: {
    sections: {
      personas: Personas,
    },
    apiRefs: [personasApiRef],
    extensions: [
      NavItemBlueprint.create({
        name: "personas",
        href: "/admin/personas",
        label: "Personas",
        section: "Config",
        order: 50,
        icon: UserCog,
      }),
    ],
  },
  activate(ctx) {
    const merged = ctx.config.get<readonly Persona[]>("personas");
    const personas: readonly Persona[] = Array.isArray(merged) ? merged : [];
    const byId = new Map<string, Persona>(
      personas.map((p) => [p.id, p] as const),
    );

    ctx.api.register(personasApiRef, {
      getLabel(personaKind) {
        return byId.get(personaKind)?.label;
      },
      getAffordances(personaKind) {
        const p = byId.get(personaKind);
        if (p === undefined) return undefined;
        return {
          canAuthorThreads: p.canAuthorThreads,
          canAuthorBroadcasts: p.canAuthorBroadcasts,
        };
      },
      listIds() {
        return [...byId.keys()];
      },
    });

    ctx.logger.info(
      `personas: activated with ${String(personas.length)} persona(s)`,
    );
  },
});
