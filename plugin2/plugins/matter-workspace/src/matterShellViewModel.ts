// matterShellView — the matter shell's business logic + non-UI state as a
// pure per-request selector (component-logic-separation.md). Resolves the
// matter, enforces the matter.read gate, runs every document.read filter
// (Files tab, activity rail, ?doc= ProfilePane — the FERPA pre-share floor),
// computes the meeting-notice affordance gate, picks the active tab/body, and
// returns a render-ready VM with the breadcrumb as *segments* (data, not JSX).
// MatterShellView renders it with no API access; the thin page renders the
// breadcrumb through breadcrumbApiRef and maps `not-found` → notFound().

import { accessControlApiRef, identityApiRef } from "@plugin/core";
import type { BreadcrumbSegment } from "@plugin/plugin-breadcrumb";
import {
  documentApiRef,
  profileRecipientIds,
  type AuditRecord,
  type Document as ApiDocument,
} from "@plugin/document";
import { matterApiRef } from "@plugin/matter";
import { directoryApiRef, type Party } from "@plugin/plugin-directory";
import type { PageRenderContext } from "@plugin/ui";
import { workflowApiRef, type Workflow } from "@plugin/workflow";
import {
  getMatter,
  getMatterDisplay,
  type ActivityItem,
  type DocumentSource,
  type DocumentState,
  type DocumentSummary,
  type DocumentType,
  type ImportantDate,
  type MatterIdentity,
  type MatterStatusPill,
  type MatterTransferIn,
  type PersonaKindForDisplay,
} from "./mockData.js";

function readTransferIn(
  identifiers: Readonly<Record<string, unknown>>,
): MatterTransferIn | undefined {
  const raw = identifiers["transferIn"];
  if (raw === undefined || raw === null || typeof raw !== "object") {
    return undefined;
  }
  const o = raw as Record<string, unknown>;
  const priorDistrict = o["priorDistrict"];
  const priorIepDate = o["priorIepDate"];
  const receivedAt = o["receivedAt"];
  const stopgapEndsAt = o["stopgapEndsAt"];
  if (
    typeof priorDistrict !== "string" ||
    typeof priorIepDate !== "string" ||
    typeof receivedAt !== "string" ||
    typeof stopgapEndsAt !== "string"
  ) {
    return undefined;
  }
  const priorIepDocId = o["priorIepDocId"];
  return {
    priorDistrict,
    priorIepDate,
    receivedAt,
    stopgapEndsAt,
    ...(typeof priorIepDocId === "string" ? { priorIepDocId } : {}),
  };
}

function synthesizeMatter(
  id: string,
  title: string,
  identifiers: Readonly<Record<string, unknown>> = {},
): MatterIdentity {
  const transferIn = readTransferIn(identifiers);
  return {
    id,
    type: "student",
    title,
    grade: "—",
    school: "—",
    summary: "",
    status: [],
    partyIds: [],
    importantDates: [],
    documentIds: [],
    ...(transferIn !== undefined ? { transferIn } : {}),
  };
}

function toSummary(doc: ApiDocument): DocumentSummary {
  return {
    id: doc.id,
    matterId: doc.matterId,
    type: doc.type as DocumentType,
    title: doc.title,
    state: doc.state as DocumentState,
    source: doc.source as DocumentSource,
    authorPartyId: doc.authorPartyId,
    recipientPartyIds: profileRecipientIds(doc),
    updatedAt: doc.updatedAt,
    previewLine: doc.previewLine,
  };
}

function toActivityItem(record: AuditRecord): ActivityItem {
  const hasDocument = record.documentId !== "";
  const actorPartyId = record.actorPartyId ?? "";
  const href = hasDocument
    ? `/matters/${record.matterId}/documents/${record.documentId}`
    : actorPartyId !== ""
      ? `/people/${actorPartyId}`
      : undefined;
  return {
    recordId: record.recordId,
    eventId: record.eventId,
    pluginId: record.pluginId,
    outcome: record.outcome,
    at: record.at,
    actorPartyId,
    summary: record.summary,
    ...(hasDocument ? { documentId: record.documentId } : {}),
    ...(href !== undefined ? { href } : {}),
  };
}

export type MatterShellBodyVM =
  | {
      readonly kind: "files";
      readonly matterId: string;
      readonly documents: readonly DocumentSummary[];
      readonly selectedDocId: string | undefined;
      readonly query: string;
      readonly sort: string;
      readonly composeNoticeWorkflowId?: string;
    }
  | {
      readonly kind: "overview";
      readonly matter: MatterIdentity;
      readonly summary: string;
      readonly importantDates: readonly ImportantDate[];
      readonly documents: readonly DocumentSummary[];
      readonly parties: readonly Party[];
      readonly workflows: readonly Workflow[];
      readonly viewerKind: PersonaKindForDisplay | null;
      readonly needsGuardian: boolean;
      readonly currentIepDocument?: ApiDocument;
    };

export interface MatterShellRightRailVM {
  readonly document: DocumentSummary;
  readonly closeHref: string;
  readonly openHref: string;
  readonly typeLabel: string;
  readonly versionCount: number;
  readonly relatedActivity: readonly ActivityItem[];
}

export type MatterShellVM =
  | { readonly kind: "not-found" }
  | {
      readonly kind: "ready";
      readonly matter: MatterIdentity;
      readonly tab: string;
      readonly statusPills: readonly MatterStatusPill[];
      readonly activity: readonly ActivityItem[];
      readonly trail: readonly BreadcrumbSegment[];
      readonly body: MatterShellBodyVM;
      readonly rightRail?: MatterShellRightRailVM;
    };

export async function matterShellView(
  ctx: PageRenderContext,
): Promise<MatterShellVM> {
  const matterId = ctx.params["matterId"] ?? "";
  let matter = getMatter(matterId);
  if (matter === undefined) {
    const matters = await ctx.getApi(matterApiRef);
    const stored = matters.getMatter(matterId);
    if (stored === undefined) return { kind: "not-found" };
    matter = synthesizeMatter(stored.id, stored.title, stored.identifiers);
  }

  const identity = await ctx.getApi(identityApiRef);
  const persona = await identity.getActivePersona();

  // Matter-read gate. not-found (not 403) so URL probing doesn't confirm
  // the matter exists.
  if (persona === null || persona === undefined) return { kind: "not-found" };
  const accessControl = await ctx.getApi(accessControlApiRef);
  const principal = { personId: persona.id, kind: persona.kind };
  const matterRead = await accessControl.canRead(
    "matter.read",
    { matterId },
    principal,
  );
  if (!matterRead.ok) return { kind: "not-found" };
  const personaKind = persona.kind as PersonaKindForDisplay;

  const docs = await ctx.getApi(documentApiRef);
  const apiDocuments = docs.listDocumentsForMatter(matterId);

  const directory = await ctx.getApi(directoryApiRef);
  const edgePartyIds = directory.listPartyIdsForMatter(matterId);
  // A student with no guardian on file is a real gap: consent and
  // signature steps wait on a "family" that doesn't exist. Surface it
  // to staff so they can add/assign one before the journey stalls.
  const hasGuardian =
    directory.listPartyIdsForMatter(matterId, ["family"]).length > 0;
  const overviewParties = directory.getByIds(
    matter.partyIds.length > 0 ? matter.partyIds : edgePartyIds,
  );

  const MESSAGE_TYPES = new Set(["message", "phone_log", "email"]);
  // Document filtering routes through the document.read policy. The
  // policy enforces §300.503 / FERPA pre-share state hiding for
  // family / student personas — no inline draft-state set lives
  // here. Messages stay filtered out by type because they have
  // their own surface (the inbox).
  const fileDocumentsRaw = apiDocuments.filter(
    (d) => !MESSAGE_TYPES.has(d.type),
  );
  const fileDocuments = await accessControl.filterReadable(
    "document.read",
    fileDocumentsRaw,
    principal,
    (d) => ({
      documentId: d.id,
      matterId: d.matterId,
      state: d.state,
      authorPartyId: d.authorPartyId,
    }),
  );
  const documents = fileDocuments.map(toSummary);

  // Activity rail must respect document.read too. Without this, the
  // rail leaks "Casey Liu Drafted PWN ..." audit lines to parents
  // for documents they can't open (the document detail surface 404s
  // but the rail still names the doc + links it). Same FERPA shape
  // the Files tab fix iter #9 closed, different surface.
  const rawAudit = docs.getAuditForMatter(matterId);
  // Constant-query readability gate: filterReadable evaluates
  // document.read for the whole set in a bounded number of queries
  // (was a per-document canRead() loop — an O(documents) N+1 edge-load).
  const readableDocIds = new Set(
    (
      await accessControl.filterReadable("document.read", apiDocuments, principal, (d) => ({
        documentId: d.id,
        matterId: d.matterId,
        state: d.state,
        authorPartyId: d.authorPartyId,
      }))
    ).map((d) => d.id),
  );
  const filteredAudit = rawAudit.filter((r) => {
    if (r.documentId === null || r.documentId === undefined) return true;
    return readableDocIds.has(r.documentId);
  });
  const activity = filteredAudit.map(toActivityItem);

  const currentIepDoc = apiDocuments
    .filter((d) => d.type === "iep")
    .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))[0];

  const workflows = await ctx.getApi(workflowApiRef);
  const matterWorkflows = workflows.listWorkflowsForMatter(matterId);

  // Compose-meeting-notice creator: same gate as on the workflow
  // detail page but surfaced on the matter's Files tab so Casey can
  // also reach it from her natural "I'm prepping the next meeting"
  // surface. The ARD ID is the FIRST proposed ARD/annual_review on
  // this matter — if there's somehow more than one, this picks
  // deterministically (rare).
  const proposedArd = matterWorkflows.find(
    (w) =>
      (w.type === "ard" || w.type === "annual_review") &&
      w.state === "proposed",
  );
  const composeNoticeWorkflowId: string | undefined =
    proposedArd !== undefined
      ? (
          await accessControl.canPerform(
            "meeting-notice.create",
            { workflowId: proposedArd.id, matterId: proposedArd.matterId },
            { personId: persona.id, kind: persona.kind },
          )
        ).ok
        ? proposedArd.id
        : undefined
      : undefined;

  const display = getMatterDisplay(matter, personaKind);
  const tab = ctx.searchParams.get("tab") ?? "overview";
  const selectedDocIdRaw = ctx.searchParams.get("doc") ?? undefined;
  // Same document.read gate as the document detail page. Without
  // this, ?doc=<draft-pwn-id> on the matter shell URL renders the
  // doc's title + preview in the ProfilePane even though the
  // detail surface 404s.
  const selectedDocId =
    selectedDocIdRaw !== undefined && readableDocIds.has(selectedDocIdRaw)
      ? selectedDocIdRaw
      : undefined;
  const filesQuery = ctx.searchParams.get("q") ?? "";
  const filesSort = ctx.searchParams.get("sort") ?? "recent";
  const selectedApiDoc =
    selectedDocId !== undefined ? docs.getDocument(selectedDocId) : undefined;
  const selectedDoc =
    selectedApiDoc !== undefined ? toSummary(selectedApiDoc) : undefined;

  let rightRail: MatterShellRightRailVM | undefined;
  if (
    selectedDoc !== undefined &&
    selectedApiDoc !== undefined &&
    selectedDoc.matterId === matter.id
  ) {
    const typeDef = docs.getTypeDefinition(selectedDoc.type);
    rightRail = {
      document: selectedDoc,
      closeHref: `/matters/${matter.id}?tab=files`,
      openHref: `/matters/${matter.id}/documents/${selectedDoc.id}`,
      typeLabel: typeDef?.label ?? selectedDoc.type,
      versionCount: docs.listVersionsForDocument(selectedDoc.id).length,
      relatedActivity: activity.filter((a) => a.documentId === selectedDoc.id),
    };
  }

  const body: MatterShellBodyVM =
    tab === "files"
      ? {
          kind: "files",
          matterId: matter.id,
          documents,
          selectedDocId,
          query: filesQuery,
          sort: filesSort,
          ...(composeNoticeWorkflowId !== undefined
            ? { composeNoticeWorkflowId }
            : {}),
        }
      : {
          kind: "overview",
          matter,
          summary: display.summary,
          importantDates: display.importantDates,
          documents,
          parties: overviewParties,
          workflows: matterWorkflows,
          viewerKind: personaKind ?? null,
          needsGuardian: !hasGuardian,
          ...(currentIepDoc !== undefined
            ? { currentIepDocument: currentIepDoc }
            : {}),
        };

  const trail: BreadcrumbSegment[] = [
    { label: "Matters", href: "/" },
    {
      label: matter.title,
      ...(tab === "overview" ? {} : { href: `/matters/${matter.id}` }),
    },
  ];
  if (tab === "files") trail.push({ label: "Files" });

  return {
    kind: "ready",
    matter,
    tab,
    statusPills: display.status,
    activity,
    trail,
    body,
    ...(rightRail !== undefined ? { rightRail } : {}),
  };
}
