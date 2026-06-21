/**
 * apiRefs.ts — type-only seam for sibling-plugin imports.
 *
 * Consumed by every UI plugin that renders a persona label or gates
 * a button by author affordance. Tranche 4 plugin-messages uses it
 * for "compose thread" / "compose broadcast" visibility.
 */
import { createApiRef } from "@plugin/core";

export interface PersonaAffordances {
  readonly canAuthorThreads: boolean;
  readonly canAuthorBroadcasts: boolean;
}

export interface PersonasApi {
  /** Display label for the persona kind; undefined if unknown. */
  getLabel(personaKind: string): string | undefined;
  /** Affordances for the persona kind; undefined if unknown. */
  getAffordances(personaKind: string): PersonaAffordances | undefined;
  /** Every configured persona kind. */
  listIds(): readonly string[];
}

export const personasApiRef = createApiRef<PersonasApi>({
  id: "plugin.personas",
});
