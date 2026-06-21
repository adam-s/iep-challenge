/**
 * The meeting-notice DOC over a real boot: staff create → fill the seven fields →
 * send (the §300.322(b) floor blocks a premature send). The FERPA read gate hides
 * the draft from the parent and opens on send. Cross-role + lifecycle floors hold.
 */
import { describe, it, expect } from "vitest";
import { createBackendPlugin } from "@keystone/backend-plugin-api";
import { bootTestBackend, type TestBackend } from "@keystone/backend-test-utils";
import { DirectoryPredicate } from "@keystone/plugin-directory-common";
import { directoryServiceFactory, directoryServiceRef, type DirectoryService } from "@keystone/plugin-directory-backend";
import { documentServiceFactory, documentServiceRef, type DocumentService } from "@keystone/plugin-document-backend";
import { MEETING_NOTICE_BODY_KEYS } from "@keystone/plugin-meeting-notice-common";
import { meetingNoticeBackendPlugin, type MeetingNoticeRouter } from "./index.js";

const M = "m-9";
const cm = { id: "casey", kind: "case_manager" };
const parent = { id: "pat", kind: "family" };
const fullBody = Object.fromEntries(MEETING_NOTICE_BODY_KEYS.map((k) => [k, `value for ${k}`])) as Record<string, string>;

async function boot(): Promise<{ t: TestBackend; docs: DocumentService }> {
  let dir: DirectoryService | undefined;
  let documents: DocumentService | undefined;
  const seed = createBackendPlugin({
    pluginId: "seed",
    register(reg) {
      reg.registerInit({
        deps: { directory: directoryServiceRef, documents: documentServiceRef },
        init: ({ directory, documents: d }) => {
          dir = directory;
          documents = d;
        },
      });
    },
  });
  const t = await bootTestBackend({
    features: [documentServiceFactory, directoryServiceFactory, meetingNoticeBackendPlugin, seed],
  });
  dir!.addEdge({ predicate: DirectoryPredicate.CASE_MANAGES, subject: "casey", object: M });
  dir!.addEdge({ predicate: DirectoryPredicate.GUARDIAN_OF, subject: "pat", object: M });
  return { t, docs: documents! };
}

describe("meeting-notice DOC — full chain over a real boot", () => {
  it("create → §300.322 gate → fill → FERPA gate → send; floors hold", async () => {
    const { t, docs } = await boot();
    const staff = t.client<MeetingNoticeRouter>("meeting-notice", cm);
    const family = t.client<MeetingNoticeRouter>("meeting-notice", parent);
    try {
      const created = await staff.create.mutate({ matterId: M, title: "ARD notice" });
      expect(created.state).toBe("drafted");
      expect(created.missing).toEqual([...MEETING_NOTICE_BODY_KEYS]);
      const noticeId = created.id;
      // create recorded v1 of the content history.
      expect(docs.listVersionsForDocument(noticeId).map((v) => v.changeSummary)).toEqual(["Created"]);

      // §300.322(b): premature send rejected
      await expect(staff.send.mutate({ noticeId })).rejects.toMatchObject({ data: { code: "BAD_REQUEST" } });
      // FERPA: parent can't see the draft; author can
      await expect(family.getMeetingNotice.query({ noticeId })).rejects.toMatchObject({ data: { code: "FORBIDDEN" } });
      expect((await staff.getMeetingNotice.query({ noticeId })).state).toBe("drafted");
      // family can't author
      await expect(family.create.mutate({ matterId: M, title: "x" })).rejects.toMatchObject({ data: { code: "FORBIDDEN" } });

      const filled = await staff.updateBody.mutate({ noticeId, ...fullBody });
      expect(filled.missing).toEqual([]);
      // updateBody appended v2 — the edited content as a new version.
      expect(docs.listVersionsForDocument(noticeId).map((v) => v.changeSummary)).toEqual(["Created", "Updated"]);

      const sent = await staff.send.mutate({ noticeId });
      expect(sent.state).toBe("sent");
      // FERPA gate opens for the parent after send
      expect((await family.getMeetingNotice.query({ noticeId })).state).toBe("sent");

      // sent is locked + re-send is a conflict
      await expect(staff.updateBody.mutate({ noticeId, purpose: "x" })).rejects.toMatchObject({ data: { code: "CONFLICT" } });
      await expect(staff.send.mutate({ noticeId })).rejects.toMatchObject({ data: { code: "CONFLICT" } });
    } finally {
      await t.stop();
    }
  });
});
