/**
 * The progress-reporting tRPC router — create/updateBody/send over the document
 * substrate, with the RECURRING clock chain (the P2 idiom this plugin exists to
 * prove): sending period N satisfies `progress:<n>` and arms `progress:<n+1>`
 * at +interval. The period index is DERIVED from the record (sent reports + 1),
 * never stored — restart-safe like everything else clocks-as-data. Sending
 * emits the family-visible timeline envelope and bumps a version snapshot (the
 * sent report is a frozen record like any other instrument).
 */
import { randomUUID } from "node:crypto";
import {
  protectedProcedure,
  router,
  TRPCError,
  type AccessControlService,
  type AuditorService,
  type DeadlinesService,
  type DrizzleClient,
} from "@keystone/backend-plugin-api";
import type { DocumentService } from "@keystone/plugin-document-backend";
import type { DirectoryService } from "@keystone/plugin-directory-backend";
import type { MatterService } from "@keystone/plugin-matter-backend";
import type { Document } from "@keystone/plugin-document-common";
import {
  CreateProgressReportInput,
  PROGRESS_CHANNEL,
  PROGRESS_DOC_TYPE,
  PROGRESS_INTERVAL_DAYS,
  PROGRESS_NOTICE,
  PROGRESS_STATUS_LABELS,
  PROGRESS_TOPIC,
  ProgressIdInput,
  progressAuthorPolicy,
  progressClockId,
  UpdateProgressBodyInput,
  type ProgressProfile,
} from "@keystone/plugin-progress-common";

export { PROGRESS_CHANNEL } from "@keystone/plugin-progress-common";

export interface ProgressRouterDeps {
  readonly db: DrizzleClient;
  readonly documents: DocumentService;
  readonly directory: DirectoryService;
  readonly matters: MatterService;
  readonly accessControl: AccessControlService;
  readonly auditor: AuditorService;
  readonly deadlines: DeadlinesService;
  readonly onChanged?: () => void;
}

export interface ProgressReportView {
  readonly id: string;
  readonly matterId: string;
  readonly title: string;
  readonly state: string;
  readonly body: ProgressProfile;
  readonly updatedAt: string;
}

const toView = (d: Document): ProgressReportView => ({
  id: d.id,
  matterId: d.matterId,
  title: d.title,
  state: d.state,
  body: d.profile as ProgressProfile,
  updatedAt: d.updatedAt,
});

export function createProgressRouter(deps: ProgressRouterDeps) {
  const enforce = (principal: { id: string; kind: string }, matterId: string): void => {
    const decision = deps.accessControl.canPerform(
      progressAuthorPolicy,
      { matterId },
      principal,
      deps.directory.edgesForSubject(principal.id),
    );
    if (!decision.allowed) throw new TRPCError({ code: "FORBIDDEN", message: decision.reason ?? "denied" });
  };

  const requireReport = (id: string): Document => {
    const doc = deps.documents.getDocument(id);
    if (doc === undefined || doc.type !== PROGRESS_DOC_TYPE) {
      throw new TRPCError({ code: "NOT_FOUND", message: `progress report "${id}" not found` });
    }
    return doc;
  };

  const sentCount = (matterId: string): number =>
    deps.documents.listDocumentsForMatter(matterId).filter((d) => d.type === PROGRESS_DOC_TYPE && d.state === "sent").length;

  return router({
    create: protectedProcedure.input(CreateProgressReportInput).mutation(({ ctx, input }): ProgressReportView => {
      enforce(ctx.principal, input.matterId);
      if (deps.matters.getMatter(input.matterId) === undefined) {
        throw new TRPCError({ code: "NOT_FOUND", message: `matter "${input.matterId}" not found` });
      }
      const id = `progress-${randomUUID()}`;
      deps.db.transaction(() => {
        deps.documents.createDocument({
          id,
          matterId: input.matterId,
          type: PROGRESS_DOC_TYPE,
          title: input.title,
          state: "drafted",
          source: "school",
          authorPartyId: ctx.principal.id,
          profile: {},
          previewLine: "",
        });
        deps.auditor.emit({ channel: PROGRESS_CHANNEL, action: "drafted", principalId: ctx.principal.id, targetId: input.matterId, payload: { documentId: id } });
      });
      try {
        deps.onChanged?.();
      } catch {
        // committed; realtime is fire-and-forget
      }
      return toView(requireReport(id));
    }),

    updateBody: protectedProcedure.input(UpdateProgressBodyInput).mutation(({ ctx, input }): ProgressReportView => {
      const doc = requireReport(input.reportId);
      enforce(ctx.principal, doc.matterId);
      if (doc.state !== "drafted") {
        throw new TRPCError({ code: "CONFLICT", message: "a sent report is a frozen record — draft a new one" });
      }
      const { reportId: _ignored, ...fields } = input;
      const next: Record<string, unknown> = { ...doc.profile };
      for (const [k, v] of Object.entries(fields)) if (v !== undefined) next[k] = v;
      deps.documents.updateDocumentProfile(doc.id, next);
      return toView(requireReport(doc.id));
    }),

    /**
     * SEND — share with the family, freeze a version, and run the recurring
     * clock chain: satisfy this period's clock, arm the next period's.
     */
    send: protectedProcedure.input(ProgressIdInput).mutation(({ ctx, input }): ProgressReportView => {
      const doc = requireReport(input.reportId);
      enforce(ctx.principal, doc.matterId);
      if (doc.state !== "drafted") {
        throw new TRPCError({ code: "CONFLICT", message: `report is "${doc.state}" — only a draft can be sent` });
      }
      const body = doc.profile as ProgressProfile;
      const period = sentCount(doc.matterId) + 1; // this send IS period N
      const now = new Date();
      deps.db.transaction(() => {
        deps.documents.updateDocumentState(doc.id, "sent");
        deps.documents.addVersion({
          documentId: doc.id,
          snapshot: { title: doc.title, profile: doc.profile },
          changeSummary: "Shared with the family",
          createdByPartyId: ctx.principal.id,
        });
        // The chain: this period's clock is satisfied (if armed), the next is armed.
        deps.deadlines.satisfy(doc.matterId, progressClockId(period));
        deps.deadlines.arm({
          targetId: doc.matterId,
          clockId: progressClockId(period + 1),
          channel: PROGRESS_CHANNEL,
          dueAt: new Date(now.getTime() + PROGRESS_INTERVAL_DAYS * 24 * 60 * 60 * 1000).toISOString(),
          topic: PROGRESS_TOPIC,
          notice: PROGRESS_NOTICE,
        });
        deps.auditor.emit({
          channel: PROGRESS_CHANNEL,
          action: "sent",
          principalId: ctx.principal.id,
          targetId: doc.matterId,
          payload: {
            documentId: doc.id,
            period,
            timeline: {
              title: "Progress update shared",
              detail: body.status !== undefined ? PROGRESS_STATUS_LABELS[body.status] : doc.title,
              visibility: "family",
            },
          },
        });
      });
      try {
        deps.onChanged?.();
      } catch {
        // committed; realtime is fire-and-forget
      }
      return toView(requireReport(doc.id));
    }),

    /** The matter's reports, newest first — readable by anyone who passes matter.read upstream surfaces; here authors only. */
    list: protectedProcedure.input(CreateProgressReportInput.pick({ matterId: true })).query(({ ctx, input }): readonly ProgressReportView[] => {
      enforce(ctx.principal, input.matterId);
      return deps.documents
        .listDocumentsForMatter(input.matterId)
        .filter((d) => d.type === PROGRESS_DOC_TYPE)
        .map(toView);
    }),
  });
}

export type ProgressRouter = ReturnType<typeof createProgressRouter>;
