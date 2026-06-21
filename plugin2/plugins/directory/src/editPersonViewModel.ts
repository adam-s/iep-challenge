// editPersonView — the /people/:id/edit page's business logic + non-UI state as
// a pure per-request selector (component-logic-separation.md). Resolves the
// party, runs the directory.updatePerson gate, and reads the seed flag (only
// runtime-added rows are mutable). Returns a discriminated EditPersonPageVM
// with the breadcrumb as segments. EditPersonPageView renders the form (or the
// denial / seed-locked empty-state) with no API access; the thin page renders
// the breadcrumb and maps `not-found` → notFound().

import { accessControlApiRef, identityApiRef } from "@plugin/core";
import type { BreadcrumbSegment } from "@plugin/plugin-breadcrumb";
import type { PageRenderContext } from "@plugin/ui";
import { directoryApiRef } from "./apiRefs.js";
import { getDenialCopy } from "./denialCopy.js";

export type EditDecision =
  | { readonly ok: true }
  | { readonly ok: false; readonly short: string; readonly long: string };

export type EditPersonPageVM =
  | { readonly kind: "not-found" }
  | {
      readonly kind: "ready";
      readonly partyId: string;
      readonly displayName: string;
      readonly role: string;
      readonly initials: string;
      readonly decision: EditDecision;
      readonly isSeed: boolean;
      readonly trail: readonly BreadcrumbSegment[];
    };

export async function editPersonView(
  ctx: PageRenderContext,
): Promise<EditPersonPageVM> {
  const partyId = ctx.params["partyId"] ?? "";
  const directory = await ctx.getApi(directoryApiRef);
  const party = directory.getById(partyId);
  if (party === undefined) return { kind: "not-found" };

  const identity = await ctx.getApi(identityApiRef);
  const persona = await identity.getActivePersona();

  let decision: EditDecision = {
    ok: false,
    short: "Sign in to edit people.",
    long: "Switch personas from the top-right menu.",
  };
  if (persona !== undefined && persona !== null) {
    const accessControl = await ctx.getApi(accessControlApiRef);
    const result = await accessControl.canPerform(
      "directory.updatePerson",
      { partyId },
      { personId: persona.id, kind: persona.kind },
    );
    if (result.ok) {
      decision = { ok: true };
    } else {
      const copy = getDenialCopy("directory.updatePerson");
      decision = { ok: false, short: copy.short, long: copy.long };
    }
  }

  // Seed (district-configured) parties can't be mutated by the store — only
  // runtime-added rows are editable. Read the API-stamped source, NOT
  // personaCapable (which is derived from kind and misclassifies both
  // runtime-added staff and seed students).
  const isSeed = party.isSeed === true;

  const trail: BreadcrumbSegment[] = [
    { label: "People", href: "/people" },
    { label: party.displayName, href: `/people/${partyId}` },
    { label: "Edit" },
  ];

  return {
    kind: "ready",
    partyId,
    displayName: party.displayName,
    role: party.role,
    initials: party.initials,
    decision,
    isSeed,
    trail,
  };
}
