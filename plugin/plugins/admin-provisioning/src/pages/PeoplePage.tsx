/**
 * /admin/people — the full people directory (iter 79x rename from
 * /admin/staff).
 *
 * Holds every person the platform knows about: staff (case managers,
 * teachers, specialists, administrators, evaluators) AND family
 * members (parents, guardians). The original "Staff" name predated
 * adding family — the user surfaced the mismatch when the new-student
 * form needed an inline parent flow.
 *
 * Built per the design fundamentals in plugin/temp/design-polish-
 * reference.md:
 *   - Real DataTable, not card-list
 *   - Search + filter chips in PageToolbar
 *   - Hover row highlight; sortable columns; density toggle
 *   - Avatar + name (primary) with role subtext (secondary)
 *   - Status pills with tone-matched bg/fg
 *   - "+ Add person" opens a Drawer (slide-in), not a stacked form
 *   - Empty state with prominent CTA
 *   - PersonaGate gates the page; matches /admin/students
 *
 * Server component reads data + persona; the client subtree
 * (PeopleWorkspace) owns search/filter/density state.
 */
import type { ReactNode } from "react";
import { identityApiRef } from "@plugin/core";
import { PersonaGate, type PageRenderContext } from "@plugin/ui";
import {
  directoryApiRef,
  PERSONA_KINDS,
} from "@plugin/plugin-directory/apiRefs";
import { PeopleWorkspace } from "./PeopleWorkspace.js";

export async function PeoplePage(ctx: PageRenderContext): Promise<ReactNode> {
  const identity = await ctx.getApi(identityApiRef);
  const directory = await ctx.getApi(directoryApiRef);
  const persona = await identity.getActivePersona();

  if (persona?.kind !== "administrator") {
    return (
      <PersonaGate
        persona={persona}
        requires="administrator"
        title="People"
        surfaceDescription="District admin surface — manage the IEP-team + family directory."
      >
        {() => null}
      </PersonaGate>
    );
  }

  const people = directory.list().map((p) => ({
    id: p.id,
    displayName: p.displayName,
    kind: p.kind,
  }));

  return (
    <PeopleWorkspace people={people} personaKinds={[...PERSONA_KINDS]} />
  );
}
