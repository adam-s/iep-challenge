/**
 * The meeting-notice tRPC router — a §300.322 doc-type, PWN-shaped but with a
 * plain drafted→sent document lifecycle (no machine). create makes the draft;
 * updateBody fills the seven fields (drafted only); send enforces the
 * §300.322(b) completeness floor then advances the document to "sent".
 *
 * DEFERRED (need the unlifted iep-meeting/messages, or ARD context): on send,
 * plugin2 also fired iep-meeting.sendNotice, spawned a meeting.create, and
 * delivered the notice to family inboxes via messages.send. Those notify hops
 * are wired when iep-meeting + messages land. The legal floor (the 7-field gate)
 * is here in full.
 */
import { randomUUID } from "node:crypto";
import {
  protectedProcedure,
  router,
  TRPCError,
  type AccessControlService,
  type AuditorService,
  type DrizzleClient,
  type Policy,
  type Principal,
} from "@keystone/backend-plugin-api";
import type { DocumentService } from "@keystone/plugin-document-backend";
import type { DirectoryService } from "@keystone/plugin-directory-backend";
import { documentReadPolicy } from "@keystone/plugin-document-common";
import {
  CreateMeetingNoticeInput,
  MEETING_NOTICE_BODY_KEYS,
  MEETING_NOTICE_BODY_LABELS,
  MEETING_NOTICE_DOC_TYPE,
  MeetingNoticeIdInput,
  meetingNoticeCreatePolicy,
  meetingNoticeSendPolicy,
  meetingNoticeUpdateBodyPolicy,
  missingMeetingNoticeFields,
  UpdateMeetingNoticeBodyInput,
  type MeetingNoticeBodyKey,
  type MeetingNoticeState,
  type MeetingNoticeView,
} from "@keystone/plugin-meeting-notice-common";

export interface MeetingNoticeRouterDeps {
  readonly db: DrizzleClient;
  readonly documents: DocumentService;
  readonly directory: DirectoryService;
  readonly accessControl: AccessControlService;
  readonly auditor: AuditorService;
  readonly onChanged?: () => void;
}

/** The extra optional body field beyond the seven required (situational). */
const ALL_BODY_FIELDS = [...MEETING_NOTICE_BODY_KEYS, "stateAssessmentNotice"] as const;

export function createMeetingNoticeRouter(deps: MeetingNoticeRouterDeps) {
  const enforce = (policy: Policy, matterId: string, principal: Principal): void => {
    const decision = deps.accessControl.canPerform(
      policy,
      { matterId },
      principal,
      deps.directory.edgesForSubject(principal.id),
    );
    if (!decision.allowed) throw new TRPCError({ code: "FORBIDDEN", message: decision.reason ?? "denied" });
  };

  const requireNotice = (noticeId: string) => {
    const doc = deps.documents.getDocument(noticeId);
    if (doc === undefined || doc.type !== MEETING_NOTICE_DOC_TYPE) {
      throw new TRPCError({ code: "NOT_FOUND", message: `meeting notice "${noticeId}" not found` });
    }
    return doc;
  };

  const view = (noticeId: string): MeetingNoticeView => {
    const doc = requireNotice(noticeId);
    const body: Partial<Record<MeetingNoticeBodyKey, string>> = {};
    for (const key of MEETING_NOTICE_BODY_KEYS) {
      const v = doc.profile[key];
      if (typeof v === "string") body[key] = v;
    }
    return {
      id: doc.id,
      matterId: doc.matterId,
      title: doc.title,
      state: doc.state as MeetingNoticeState,
      authorPartyId: doc.authorPartyId,
      body,
      missing: missingMeetingNoticeFields(doc.profile),
    };
  };

  return router({
    getMeetingNotice: protectedProcedure.input(MeetingNoticeIdInput).query(({ ctx, input }): MeetingNoticeView => {
      const doc = requireNotice(input.noticeId);
      const decision = deps.accessControl.canPerform(
        documentReadPolicy,
        { authorPartyId: doc.authorPartyId, matterId: doc.matterId, state: doc.state },
        ctx.principal,
        deps.directory.edgesForSubject(ctx.principal.id),
      );
      if (!decision.allowed) throw new TRPCError({ code: "FORBIDDEN", message: decision.reason ?? "denied" });
      return view(input.noticeId);
    }),

    create: protectedProcedure.input(CreateMeetingNoticeInput).mutation(({ ctx, input }): MeetingNoticeView => {
      enforce(meetingNoticeCreatePolicy, input.matterId, ctx.principal);
      const id = randomUUID();
      return deps.db.transaction((): MeetingNoticeView => {
        const created = deps.documents.createDocument({
          id,
          matterId: input.matterId,
          type: MEETING_NOTICE_DOC_TYPE,
          title: input.title,
          state: "drafted",
          source: "composer",
          authorPartyId: ctx.principal.id,
          profile: input.iepWorkflowId !== undefined ? { iepWorkflowId: input.iepWorkflowId } : {},
        });
        // v1 of the document's content history ("Created").
        deps.documents.addVersion({
          documentId: id,
          snapshot: { title: created.title, profile: created.profile },
          changeSummary: "Created",
          createdByPartyId: ctx.principal.id,
        });
        deps.auditor.emit({ channel: "meeting-notice", action: "created", principalId: ctx.principal.id, targetId: id });
        return view(id);
      });
    }),

    updateBody: protectedProcedure.input(UpdateMeetingNoticeBodyInput).mutation(({ ctx, input }): MeetingNoticeView => {
      const doc = requireNotice(input.noticeId);
      enforce(meetingNoticeUpdateBodyPolicy, doc.matterId, ctx.principal);
      if (doc.state !== "drafted") {
        throw new TRPCError({ code: "CONFLICT", message: `notice "${input.noticeId}" is "${doc.state}"; amend by composing a new notice` });
      }
      return deps.db.transaction((): MeetingNoticeView => {
        // Spread-then-overlay re-validates the WHOLE profile (strict model) —
        // a legacy out-of-schema key throws loudly until the data is regen'd
        // (the prototyping contract; dev .data is disposable).
        const next: Record<string, unknown> = { ...doc.profile };
        for (const key of ALL_BODY_FIELDS) {
          const v = (input as Record<string, unknown>)[key];
          if (typeof v === "string") next[key] = v;
        }
        deps.documents.updateDocumentProfile(input.noticeId, next);
        // Record the edited content as a new version ("commit" on the body).
        deps.documents.addVersion({
          documentId: input.noticeId,
          snapshot: { title: doc.title, profile: next },
          changeSummary: "Updated",
          createdByPartyId: ctx.principal.id,
        });
        deps.auditor.emit({ channel: "meeting-notice", action: "updated", principalId: ctx.principal.id, targetId: input.noticeId });
        return view(input.noticeId);
      });
    }),

    send: protectedProcedure.input(MeetingNoticeIdInput).mutation(({ ctx, input }): MeetingNoticeView => {
      const doc = requireNotice(input.noticeId);
      enforce(meetingNoticeSendPolicy, doc.matterId, ctx.principal);
      if (doc.state !== "drafted") {
        throw new TRPCError({ code: "CONFLICT", message: `notice "${input.noticeId}" is "${doc.state}", not drafted` });
      }
      // §300.322(b) completeness floor — enforced at the SEND boundary.
      const missing = missingMeetingNoticeFields(doc.profile);
      if (missing.length > 0) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `cannot send — §300.322(b) requires every element; missing: ${missing.map((k) => MEETING_NOTICE_BODY_LABELS[k]).join(", ")}`,
        });
      }
      const result = deps.db.transaction((): MeetingNoticeView => {
        deps.documents.updateDocumentState(input.noticeId, "sent");
        deps.auditor.emit({ channel: "meeting-notice", action: "sent", principalId: ctx.principal.id, targetId: input.noticeId });
        return view(input.noticeId);
      });
      // DEFERRED here: iep-meeting.sendNotice + meeting.create spawn + messages.send
      // delivery (need iep-meeting + messages, not yet lifted).
      try {
        deps.onChanged?.();
      } catch {
        // committed; realtime is fire-and-forget
      }
      return result;
    }),
  });
}

export type MeetingNoticeRouter = ReturnType<typeof createMeetingNoticeRouter>;
