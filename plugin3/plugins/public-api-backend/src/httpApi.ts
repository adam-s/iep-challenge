/**
 * The versioned public READ surface — `/api/public/v1/...` (the plugin mounts
 * under `/api/public`; everything here is relative). Read-only by construction:
 * only GET routes exist.
 *
 * Every request resolves its bearer token to a directory person and proceeds
 * as that Principal under the SAME rights policies + relationship edges that
 * scope the SPA — there is no public-API-specific authorization model to
 * audit separately. The FERPA posture, route by route:
 *   - no/bad token → 401 with a uniform body (no detail to enumerate against);
 *   - a matter the principal may not read → 404, identical to a nonexistent
 *     matter (the API never confirms a student record exists);
 *   - the timeline is the SHARED projection (TimelineReadService) — the same
 *     channels, envelope rule, and family/staff visibility as the app;
 *   - documents are status-level (state + signature slots, never content),
 *     filtered per-document through documentReadPolicy (a family token cannot
 *     see drafts — POST_SHARE_STATES holds here exactly as in the app), and
 *     message-type documents NEVER appear (messages are recipient-scoped,
 *     not matter-scoped — listing them by matter would leak sibling threads).
 * Reads are not audit rows (the log records actions, not polling); the token
 * row's last_used_at carries the usage trail.
 */
import { Hono } from "hono";
import type { AccessControlService, Principal } from "@keystone/backend-plugin-api";
import type { DirectoryService } from "@keystone/plugin-directory-backend";
import type { MatterService } from "@keystone/plugin-matter-backend";
import type { DocumentService } from "@keystone/plugin-document-backend";
import type { TimelineReadService } from "@keystone/plugin-messages-core-backend";
import type { Matter } from "@keystone/plugin-matter-common";
import type { Document } from "@keystone/plugin-document-common";
import { documentReadPolicy } from "@keystone/plugin-document-common";
import { matterReadPolicy } from "@keystone/plugin-matter-common";
import { MESSAGE_DOC_TYPE, type TimelineEvent } from "@keystone/plugin-messages-core-common";
import {
  PUBLIC_API_VERSION,
  type PublicApiError,
  type PublicDocument,
  type PublicMatter,
  type PublicTimelineEvent,
} from "@keystone/plugin-public-api-common";
import type { TokenService } from "./tokens.js";

export interface PublicApiDeps {
  readonly tokens: TokenService;
  readonly directory: DirectoryService;
  readonly matters: MatterService;
  readonly documents: DocumentService;
  readonly accessControl: AccessControlService;
  readonly timelineRead: TimelineReadService;
}

const unauthorized: PublicApiError = {
  error: { code: "unauthorized", message: "a valid bearer token is required" },
};
const notFound = (what: string): PublicApiError => ({
  error: { code: "not_found", message: `${what} not found` },
});

const toPublicMatter = (m: Matter): PublicMatter => ({
  id: m.id,
  type: m.type,
  title: m.title,
  createdAt: m.createdAt,
  updatedAt: m.updatedAt,
});

const toPublicEvent = (e: TimelineEvent): PublicTimelineEvent => ({
  id: e.id,
  at: e.at,
  title: e.title ?? "",
  ...(e.detail !== undefined ? { detail: e.detail } : {}),
});

export function createPublicApiApp(deps: PublicApiDeps): Hono<{ Variables: { principal: Principal } }> {
  const app = new Hono<{ Variables: { principal: Principal } }>();

  /** matterReadPolicy for this principal — the one matter gate, edges loaded. */
  const canReadMatter = (principal: Principal, matterId: string): boolean =>
    deps.accessControl.canPerform(
      matterReadPolicy,
      { matterId },
      principal,
      deps.directory.edgesForSubject(principal.id),
    ).allowed;

  // ── bearer auth on EVERYTHING (including the index — fail-closed) ──────────
  app.use("*", async (c, next) => {
    const header = c.req.header("authorization") ?? "";
    const raw = header.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : "";
    const principal = raw === "" ? undefined : deps.tokens.resolve(raw);
    if (principal === undefined) return c.json(unauthorized, 401);
    c.set("principal", principal);
    return next();
  });

  app.get(`/${PUBLIC_API_VERSION}`, (c) =>
    c.json({
      name: "keystone public read api",
      version: PUBLIC_API_VERSION,
      endpoints: [
        `/api/public/${PUBLIC_API_VERSION}/me`,
        `/api/public/${PUBLIC_API_VERSION}/matters`,
        `/api/public/${PUBLIC_API_VERSION}/matters/{matterId}`,
        `/api/public/${PUBLIC_API_VERSION}/matters/{matterId}/timeline`,
        `/api/public/${PUBLIC_API_VERSION}/matters/{matterId}/documents`,
      ],
    }),
  );

  app.get(`/${PUBLIC_API_VERSION}/me`, (c) => {
    const principal = c.get("principal");
    const person = deps.directory.getPerson(principal.id);
    // The auth middleware verified the person; a vanish between then and now reads as 401.
    if (person === undefined) return c.json(unauthorized, 401);
    return c.json({ id: person.id, kind: person.kind, displayName: person.displayName });
  });

  /** The matters this principal may read — the whole list, policy-filtered. */
  app.get(`/${PUBLIC_API_VERSION}/matters`, (c) => {
    const principal = c.get("principal");
    const matters = deps.matters.listMatters().filter((m) => canReadMatter(principal, m.id));
    return c.json({ matters: matters.map(toPublicMatter) });
  });

  app.get(`/${PUBLIC_API_VERSION}/matters/:matterId`, (c) => {
    const principal = c.get("principal");
    const matterId = c.req.param("matterId");
    const matter = deps.matters.getMatter(matterId);
    // Unknown and unreadable are the SAME answer — never confirm a record exists.
    if (matter === undefined || !canReadMatter(principal, matterId)) {
      return c.json(notFound("matter"), 404);
    }
    return c.json({ matter: toPublicMatter(matter) });
  });

  /** The matter rail, through the SHARED projection (identical to the app's). */
  app.get(`/${PUBLIC_API_VERSION}/matters/:matterId/timeline`, (c) => {
    const principal = c.get("principal");
    const matterId = c.req.param("matterId");
    if (deps.matters.getMatter(matterId) === undefined || !canReadMatter(principal, matterId)) {
      return c.json(notFound("matter"), 404);
    }
    const events = deps.timelineRead.eventsForMatter(matterId, principal.kind);
    return c.json({ events: events.map(toPublicEvent) });
  });

  /** Status-level documents: state + signature slots; never content, never messages. */
  app.get(`/${PUBLIC_API_VERSION}/matters/:matterId/documents`, (c) => {
    const principal = c.get("principal");
    const matterId = c.req.param("matterId");
    if (deps.matters.getMatter(matterId) === undefined || !canReadMatter(principal, matterId)) {
      return c.json(notFound("matter"), 404);
    }
    const edges = deps.directory.edgesForSubject(principal.id);
    const readable = deps.documents
      .listDocumentsForMatter(matterId)
      // Messages are recipient-scoped, not matter-scoped — never listed here.
      .filter((d) => d.type !== MESSAGE_DOC_TYPE)
      // The SAME per-document gate as the app: a family token sees a document
      // only in a POST-SHARE state (drafts and internal states stay invisible).
      .filter(
        (d) =>
          deps.accessControl.canPerform(
            documentReadPolicy,
            { matterId: d.matterId, state: d.state, authorPartyId: d.authorPartyId },
            principal,
            edges,
          ).allowed,
      );
    const sigsByDoc = deps.documents.listSignaturesForDocuments(readable.map((d) => d.id));
    const toPublicDocument = (d: Document): PublicDocument => ({
      id: d.id,
      type: d.type,
      title: d.title,
      state: d.state,
      createdAt: d.createdAt,
      updatedAt: d.updatedAt,
      signatures: (sigsByDoc.get(d.id) ?? []).map((s) => ({
        role: s.role,
        signedAt: s.signedAt,
        posture: s.posture,
        stale: s.stale,
      })),
    });
    return c.json({ documents: readable.map(toPublicDocument) });
  });

  return app;
}
