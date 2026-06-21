// addPersonView — the /people/new page's business logic + non-UI state as a
// pure per-request selector (component-logic-separation.md). Runs the
// directory.addPerson gate, parses the ?intent= seed, and — when the link came
// from a matter ("Add another guardian for …") — resolves linkToMatter + the
// assignable-existing-guardians candidates. Returns a render-ready
// AddPersonPageVM with the breadcrumb as segments. AddPersonPageView renders
// the form (or denial) with no API access.

import { accessControlApiRef, identityApiRef } from "@plugin/core";
import { matterApiRef } from "@plugin/matter";
import type { BreadcrumbSegment } from "@plugin/plugin-breadcrumb";
import type { PageRenderContext } from "@plugin/ui";
import { directoryApiRef } from "./apiRefs.js";
import { getDenialCopy } from "./denialCopy.js";
import type { Intent } from "./components/personIntake.js";
import type { AssignableGuardian } from "./components/useAddPersonForm.js";

const VALID_INTENTS: ReadonlySet<string> = new Set<Intent>([
  "family",
  "student",
  "staff",
  "transfer_in",
]);

export type AddPersonDecision =
  | { readonly ok: true }
  | { readonly ok: false; readonly short: string; readonly long: string };

export interface AddPersonPageVM {
  readonly decision: AddPersonDecision;
  readonly initialIntent?: Intent;
  readonly linkToMatter?: { readonly matterId: string; readonly title: string };
  readonly assignableGuardians: readonly AssignableGuardian[];
  readonly trail: readonly BreadcrumbSegment[];
}

export async function addPersonView(
  ctx: PageRenderContext,
): Promise<AddPersonPageVM> {
  const identity = await ctx.getApi(identityApiRef);
  const persona = await identity.getActivePersona();

  let decision: AddPersonDecision = {
    ok: false,
    short: "Sign in to add people.",
    long: "Switch to a case manager or administrator persona from the top-right menu.",
  };
  if (persona !== undefined && persona !== null) {
    const accessControl = await ctx.getApi(accessControlApiRef);
    const result = await accessControl.canPerform(
      "directory.addPerson",
      {},
      { personId: persona.id, kind: persona.kind },
    );
    if (result.ok) {
      decision = { ok: true };
    } else {
      const copy = getDenialCopy("directory.addPerson");
      decision = { ok: false, short: copy.short, long: copy.long };
    }
  }

  const intentParam = ctx.searchParams.get("intent") ?? undefined;
  const initialIntent: Intent | undefined =
    intentParam !== undefined && VALID_INTENTS.has(intentParam)
      ? (intentParam as Intent)
      : undefined;

  // When the link comes from a matter page ("Add another guardian for Tahlia")
  // the matterId carries the student to link to, so the form doesn't force a
  // new-student field.
  const matterIdParam = ctx.searchParams.get("matterId") ?? undefined;
  let linkToMatter: { matterId: string; title: string } | undefined;
  let assignableGuardians: readonly AssignableGuardian[] = [];
  if (matterIdParam !== undefined && matterIdParam.length > 0) {
    const matters = await ctx.getApi(matterApiRef);
    const m = matters.getMatter(matterIdParam);
    if (m !== undefined) {
      linkToMatter = { matterId: m.id, title: m.title };
      // Existing parents available to assign in one click: persona-capable
      // family parties (so the assigned guardian can actually act on consent /
      // signatures) who aren't already on this matter.
      const directory = await ctx.getApi(directoryApiRef);
      const alreadyLinked = new Set(
        directory.listPartyIdsForMatter(m.id, ["family"]),
      );
      assignableGuardians = directory
        .list()
        .filter(
          (p) =>
            p.kind === "family" && p.personaCapable && !alreadyLinked.has(p.id),
        )
        .map((p) => ({ id: p.id, displayName: p.displayName, role: p.role }));
    }
  }

  const trail: BreadcrumbSegment[] = [
    { label: "People", href: "/people" },
    { label: "Add" },
  ];

  return {
    decision,
    ...(initialIntent !== undefined ? { initialIntent } : {}),
    ...(linkToMatter !== undefined ? { linkToMatter } : {}),
    assignableGuardians,
    trail,
  };
}
