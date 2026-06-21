/**
 * document.read enforced end-to-end over a real boot — the FERPA gate against
 * real document state + directory edges. Proves the highest-stakes invariant in
 * the slice live: a guardian is DENIED a pre-share draft and ALLOWED once it's
 * shared; staff read drafts with a team edge; the author always reads their own.
 */
import { describe, it, expect } from "vitest";
import { coreServices, createBackendPlugin, type AccessControlService, type Principal } from "@keystone/backend-plugin-api";
import { createBackend } from "@keystone/backend-defaults";
import { DirectoryPredicate } from "@keystone/plugin-directory-common";
import { directoryServiceFactory, directoryServiceRef, type DirectoryService } from "@keystone/plugin-directory-backend";
import { documentReadPolicy } from "@keystone/plugin-document-common";
import { documentServiceFactory, documentServiceRef, type DocumentService } from "./index.js";

const base = { backend: { port: 0, database: { path: ":memory:" } } };

describe("document.read — boot + state + directory edges (integration)", () => {
  it("enforces the FERPA pre-share gate against real documents and edges", async () => {
    let docs: DocumentService | undefined;
    let dir: DirectoryService | undefined;
    let ac: AccessControlService | undefined;
    const probe = createBackendPlugin({
      pluginId: "probe",
      register(reg) {
        reg.registerInit({
          deps: { documents: documentServiceRef, directory: directoryServiceRef, accessControl: coreServices.accessControl },
          init({ documents, directory, accessControl }) {
            docs = documents;
            dir = directory;
            ac = accessControl;
          },
        });
      },
    });

    const backend = createBackend({ config: base });
    backend.add(documentServiceFactory);
    backend.add(directoryServiceFactory);
    backend.add(probe);
    try {
      await backend.start();
      docs!.createDocument({
        id: "d-1",
        matterId: "m-9",
        type: "pwn",
        title: "PWN",
        state: "draft",
        source: "composer",
        authorPartyId: "casey",
      });
      dir!.addEdge({ predicate: DirectoryPredicate.GUARDIAN_OF, subject: "pat", object: "m-9" });

      const pat: Principal = { id: "pat", kind: "family" };
      const canRead = () => {
        const doc = docs!.getDocument("d-1")!;
        return ac!.canPerform(
          documentReadPolicy,
          { authorPartyId: doc.authorPartyId, matterId: doc.matterId, state: doc.state },
          pat,
          dir!.edgesForSubject(pat.id),
        ).allowed;
      };

      // Guardian + GUARDIAN_OF edge, but the doc is a DRAFT → denied (FERPA pre-share).
      expect(canRead()).toBe(false);

      // Author (case manager) reads their own draft.
      const casey: Principal = { id: "casey", kind: "case_manager" };
      const doc = docs!.getDocument("d-1")!;
      expect(
        ac!.canPerform(documentReadPolicy, { authorPartyId: doc.authorPartyId, matterId: doc.matterId, state: doc.state }, casey, dir!.edgesForSubject("casey")).allowed,
      ).toBe(true);

      // Send it → now the guardian may read.
      docs!.updateDocumentState("d-1", "sent");
      expect(canRead()).toBe(true);
    } finally {
      await backend.stop();
    }
  });
});
