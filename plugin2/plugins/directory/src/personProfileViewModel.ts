// personProfileView — the /people/:id profile's business logic + non-UI state
// as a pure per-request selector (component-logic-separation.md). Runs the
// FERPA directory gate (staff see anyone; family/student see only people who
// share a matter with them), the directory.updatePerson edit gate, and the
// viewer-scoped linked-matters list (matter.read filtered). Returns a
// discriminated PersonProfileVM with the breadcrumb as segments (data, not
// JSX). PersonProfileView renders with no API access; the thin page renders the
// breadcrumb and maps `not-found` → notFound().

import {
  accessControlApiRef,
  humanizeIdentifier,
  identityApiRef,
} from "@plugin/core";
import { matterApiRef } from "@plugin/matter";
import type { BreadcrumbSegment } from "@plugin/plugin-breadcrumb";
import type { PageRenderContext } from "@plugin/ui";
import { directoryApiRef } from "./apiRefs.js";
import { getDenialCopy } from "./denialCopy.js";
import { STAFF_DIRECTORY_TRUST } from "./staffTrust.js";

const RELATIONSHIP_LABEL: Readonly<Record<string, string>> = {
  "directory.CASE_MANAGES": "Case manager",
  "directory.GUARDIAN_OF": "Guardian",
  "directory.TEACHES": "Teacher",
  "directory.IS_STUDENT": "Student of record",
};

function relationshipLabel(predicate: string): string {
  return (
    RELATIONSHIP_LABEL[predicate] ??
    humanizeIdentifier(predicate.split(".").pop() ?? predicate)
  );
}

export type CanEdit =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: string };

export interface ProfileLinkRowVM {
  readonly id: string;
  readonly relationship: string;
  readonly matterId: string;
  readonly matterTitle: string;
}

export type PersonProfileVM =
  | { readonly kind: "not-found" }
  | {
      readonly kind: "ready";
      readonly partyId: string;
      readonly displayName: string;
      readonly initials: string;
      readonly personaKind: string;
      readonly role: string;
      readonly canEdit: CanEdit;
      readonly trail: readonly BreadcrumbSegment[];
      readonly linkRows: readonly ProfileLinkRowVM[];
    };

function activeEdges<T extends { readonly endAt: string | null }>(
  edges: readonly T[],
): readonly T[] {
  return edges.filter((e) => {
    if (e.endAt === null) return true;
    const ms = Date.parse(e.endAt);
    return Number.isNaN(ms) || ms > Date.now();
  });
}

export async function personProfileView(
  ctx: PageRenderContext,
): Promise<PersonProfileVM> {
  const partyId = ctx.params["partyId"] ?? "";
  const directory = await ctx.getApi(directoryApiRef);
  const party = directory.getById(partyId);
  if (party === undefined) return { kind: "not-found" };

  const identity = await ctx.getApi(identityApiRef);
  const persona = await identity.getActivePersona();
  if (persona === null || persona === undefined) return { kind: "not-found" };

  // FERPA gate: staff see the full directory; family/student see only people
  // who share a matter with them.
  if (!STAFF_DIRECTORY_TRUST.has(persona.kind) && partyId !== persona.id) {
    const myMatterIds = new Set(
      activeEdges(directory.listEdgesForParty(persona.id)).map(
        (e) => e.matterId,
      ),
    );
    let shares = false;
    for (const matterId of myMatterIds) {
      if (directory.listPartyIdsForMatter(matterId).includes(partyId)) {
        shares = true;
        break;
      }
    }
    if (!shares) return { kind: "not-found" };
  }

  const accessControl = await ctx.getApi(accessControlApiRef);
  const principal = { personId: persona.id, kind: persona.kind };
  const editResult = await accessControl.canPerform(
    "directory.updatePerson",
    { partyId },
    principal,
  );
  const canEdit: CanEdit = editResult.ok
    ? { ok: true }
    : { ok: false, reason: getDenialCopy("directory.updatePerson").short };

  // Linked-matters list, scoped to matters the VIEWER can read. Staff see
  // every linked matter; family/student only matters matter.read allows.
  const matters = await ctx.getApi(matterApiRef);
  const rawLinkRows = activeEdges(directory.listEdgesForParty(partyId));
  const scopedLinkRows = STAFF_DIRECTORY_TRUST.has(persona.kind)
    ? rawLinkRows
    : await accessControl.filterReadable(
        "matter.read",
        rawLinkRows,
        principal,
        (e) => ({ matterId: e.matterId }),
      );
  const linkRows: readonly ProfileLinkRowVM[] = scopedLinkRows.map((e) => {
    const matter = matters.getMatter(e.matterId);
    return {
      id: e.id,
      relationship: relationshipLabel(e.predicate),
      matterId: e.matterId,
      matterTitle: matter?.title ?? e.matterId,
    };
  });

  const trail: BreadcrumbSegment[] = [
    { label: "People", href: "/people" },
    { label: party.displayName },
  ];

  return {
    kind: "ready",
    partyId,
    displayName: party.displayName,
    initials: party.initials,
    personaKind: party.kind,
    role: party.role,
    canEdit,
    trail,
    linkRows,
  };
}
