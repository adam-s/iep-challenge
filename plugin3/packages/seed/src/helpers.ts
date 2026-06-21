/**
 * Seed deps + idempotent primitive helpers, shared by every scenario. Each helper
 * NO-OPS if its row already exists, so a scenario re-run (dev restart, or a test
 * that seeds twice) self-heals instead of duplicating. Helpers are pure over the
 * injected services — no boot, no HTTP, no env.
 */
import type { DeadlinesService, DrizzleClient } from "@keystone/backend-plugin-api";
import { FlowStore } from "@keystone/state-machine";
import type { MatterService } from "@keystone/plugin-matter-backend";
import type { DirectoryService } from "@keystone/plugin-directory-backend";
import type { PersonaKind } from "@keystone/plugin-directory-common";
import type { DocumentService } from "@keystone/plugin-document-backend";
import type { WorkflowService } from "@keystone/plugin-workflow-backend";
import { msgMessages, msgRecipients } from "@keystone/plugin-messages-core-backend";

/** What every scenario is handed — the domain services + the raw Drizzle client. */
export interface SeedDeps {
  readonly matter: MatterService;
  readonly directory: DirectoryService;
  readonly workflows: WorkflowService;
  readonly documents: DocumentService;
  readonly deadlines: DeadlinesService;
  /** For the messages thread rows (msg_messages / msg_recipients). */
  readonly db: DrizzleClient;
}

export function seedMatter(
  deps: SeedDeps,
  args: { readonly id: string; readonly title: string; readonly type?: string; readonly identifiers?: Readonly<Record<string, unknown>> },
): boolean {
  if (deps.matter.getMatter(args.id) !== undefined) return false;
  deps.matter.createMatter({
    id: args.id,
    type: args.type ?? "iep",
    title: args.title,
    ...(args.identifiers !== undefined ? { identifiers: args.identifiers } : {}),
  });
  return true;
}

export function seedEdge(deps: SeedDeps, args: { readonly predicate: string; readonly subject: string; readonly object: string }): void {
  if (deps.directory.hasEdge(args.predicate, args.subject, args.object)) return;
  deps.directory.addEdge({ predicate: args.predicate, subject: args.subject, object: args.object });
}

export function seedPerson(
  deps: SeedDeps,
  args: { readonly id: string; readonly displayName: string; readonly kind: PersonaKind; readonly email?: string },
): boolean {
  if (deps.directory.getPerson(args.id) !== undefined) return false;
  deps.directory.createPerson({ id: args.id, displayName: args.displayName, kind: args.kind, email: args.email ?? null });
  return true;
}

export function seedWorkflow(
  deps: SeedDeps,
  args: {
    readonly id: string;
    readonly matterId: string;
    readonly type: string;
    readonly machineId: string;
    readonly state: string;
    readonly requiredRoles?: readonly string[];
  },
): void {
  if (deps.workflows.getWorkflow(args.id) !== undefined) return;
  deps.workflows.createWorkflow({
    id: args.id,
    matterId: args.matterId,
    type: args.type as never, // a known WorkflowType string; scenarios pass the real consts
    machineId: args.machineId,
    state: args.state,
    ...(args.requiredRoles !== undefined ? { requiredRoles: args.requiredRoles as never } : {}),
  });
  // Park the MACHINE at the same state as the row — without this, the first live
  // event on a seeded workflow replays from `initial` and no-ops (row/machine
  // divergence: e.g. a seeded adjourned_recording ARD could never complete).
  new FlowStore(deps.db).park(args.machineId, args.id, args.state);
}

/**
 * Upsert a workflow's state — create it if absent, else ADVANCE the existing row
 * to `state`. The cumulative-step counterpart of `seedWorkflow` (which no-ops on
 * an existing id): a lifecycle scenario runs every step in its prefix, so the SAME
 * workflow row must move requested → granted → … as later steps run. Idempotent —
 * re-running a prefix just re-asserts the current state.
 */
export function setWorkflow(
  deps: SeedDeps,
  args: {
    readonly id: string;
    readonly matterId: string;
    readonly type: string;
    readonly machineId: string;
    readonly state: string;
    readonly requiredRoles?: readonly string[];
    /** MERGED into the row's metadata (mirrors the routers' metadataPatch). */
    readonly metadata?: Readonly<Record<string, unknown>>;
  },
): void {
  const existing = deps.workflows.getWorkflow(args.id);
  if (existing === undefined) {
    seedWorkflow(deps, args);
    if (args.metadata !== undefined) deps.workflows.updateWorkflow(args.id, { metadata: args.metadata });
    return;
  }
  deps.workflows.updateWorkflow(args.id, {
    state: args.state,
    ...(args.metadata !== undefined ? { metadata: { ...existing.metadata, ...args.metadata } } : {}),
  });
  // Keep the machine parked WITH the row as the lifecycle prefix advances it.
  new FlowStore(deps.db).park(args.machineId, args.id, args.state);
}

export function seedIep(
  deps: SeedDeps,
  args: { readonly id: string; readonly matterId: string; readonly title: string; readonly authorPartyId: string; readonly active: boolean; readonly openedAt: string },
): boolean {
  if (deps.documents.getDocument(args.id) !== undefined) return false;
  const created = deps.documents.createDocument({
    id: args.id,
    matterId: args.matterId,
    type: "iep",
    title: args.title,
    state: args.active ? "active" : "draft",
    source: "composer",
    authorPartyId: args.authorPartyId,
    profile: {},
    previewLine: "",
    createdAt: args.openedAt,
  });
  // The creation version — so every seeded IEP has a real (1-entry) history; a
  // scenario can append more with seedVersion to show the chain grow.
  deps.documents.addVersion({
    documentId: args.id,
    snapshot: { title: created.title, profile: created.profile },
    changeSummary: "Created",
    createdByPartyId: args.authorPartyId,
    at: args.openedAt,
  });
  return true;
}

/**
 * Append one content version to an existing document — a backdated "commit" so a
 * scenario can show a multi-entry history (the routers record these live; this is
 * the seed equivalent). When `body` is given it is MERGED into `profile.body` and
 * persisted before snapshotting — exactly mirroring iep.updateSections — so the
 * snapshots actually EVOLVE and the per-version diff (slice c) shows a real
 * redline. Idempotent on (document, at): a re-run won't keep growing the chain.
 */
export function seedVersion(
  deps: SeedDeps,
  args: {
    readonly documentId: string;
    readonly changeSummary: string;
    readonly createdByPartyId: string;
    readonly at: string;
    readonly body?: Readonly<Record<string, unknown>>;
  },
): void {
  const doc = deps.documents.getDocument(args.documentId);
  if (doc === undefined) return;
  if (deps.documents.listVersionsForDocument(args.documentId).some((v) => v.createdAt === args.at)) return;
  let profile = doc.profile;
  if (args.body !== undefined) {
    const mergedBody = { ...((doc.profile["body"] as Record<string, unknown> | undefined) ?? {}), ...args.body };
    profile = { ...doc.profile, body: mergedBody };
    deps.documents.updateDocumentProfile(args.documentId, profile, args.at);
  }
  deps.documents.addVersion({
    documentId: args.documentId,
    snapshot: { title: doc.title, profile },
    changeSummary: args.changeSummary,
    createdByPartyId: args.createdByPartyId,
    at: args.at,
  });
}

/**
 * One document of record (a PWN, a meeting notice, …) on a matter — the formal
 * artifacts the Files tab lists beside the IEP. A thin wrapper over createDocument
 * so a scenario can populate a realistic file room. Idempotent on id.
 */
export function seedDocument(
  deps: SeedDeps,
  args: {
    readonly id: string;
    readonly matterId: string;
    readonly type: string;
    readonly title: string;
    readonly state: string;
    readonly authorPartyId: string;
    readonly at: string;
  },
): void {
  if (deps.documents.getDocument(args.id) !== undefined) return;
  const created = deps.documents.createDocument({
    id: args.id,
    matterId: args.matterId,
    type: args.type,
    title: args.title,
    state: args.state,
    source: "school",
    authorPartyId: args.authorPartyId,
    profile: {},
    previewLine: "",
    createdAt: args.at,
    updatedAt: args.at,
  });
  // The creation version — every record doc has a real history (≥1 entry).
  deps.documents.addVersion({
    documentId: args.id,
    snapshot: { title: created.title, profile: created.profile },
    changeSummary: "Created",
    createdByPartyId: args.authorPartyId,
    at: args.at,
  });
}

/** One message threaded on a document (mirrors commentOnDocument's writes). */
export function seedComment(
  deps: SeedDeps,
  args: { readonly id: string; readonly matterId: string; readonly iepId: string; readonly author: string; readonly to: string; readonly at: string; readonly body: string },
): void {
  if (deps.documents.getDocument(args.id) !== undefined) return;
  deps.documents.createDocument({
    id: args.id,
    matterId: args.matterId,
    type: "message",
    title: args.body.slice(0, 80),
    state: "sent",
    source: "school",
    authorPartyId: args.author,
    profile: { body: args.body, recipientPartyIds: [args.to], threadRootDocumentId: args.iepId, parentDocumentId: args.iepId },
    previewLine: args.body.slice(0, 120),
    createdAt: args.at,
  });
  deps.db
    .insert(msgRecipients)
    .values({ documentId: args.id, partyId: args.to, role: "to", deliveredAt: args.at, readAt: null, pinnedAt: null, snoozedUntil: null, archivedAt: null })
    .run();
  deps.db.insert(msgMessages).values({ documentId: args.id, threadRootId: args.iepId, createdAt: args.at }).run();
}

/** Provision a signature slot; sign it (backdated) when `at` is given, else leave it pending. */
export function seedSignature(
  deps: SeedDeps,
  args: { readonly iepId: string; readonly partyId: string; readonly role: string; readonly at?: string },
): void {
  deps.documents.createSignatureRequirement({ documentId: args.iepId, partyId: args.partyId, role: args.role });
  if (args.at !== undefined) {
    // Idempotent on the ACT, not on slot signability: a STALE slot is lawfully
    // re-signable, so a bare signDocument on a seed re-run would append a
    // "healing" act bound to the new head — silently un-staling fixtures whose
    // point IS the staleness (the amendment stages). Same (party, role, at) =
    // this exact seeded signing already exists.
    const current = deps.documents
      .listSignaturesForDocument(args.iepId)
      .find((s) => s.partyId === args.partyId && s.role === args.role);
    if (current?.signedAt === args.at) return;
    deps.documents.signDocument({ documentId: args.iepId, partyId: args.partyId, role: args.role, posture: "agree", at: args.at });
  }
}
