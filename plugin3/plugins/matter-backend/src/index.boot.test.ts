/**
 * The matter.read gate enforced end-to-end over a real boot — the pattern every
 * read surface will use: inject matterService + directoryService + accessControl;
 * create a matter; gate access by loading the principal's directory edges and
 * calling canPerform(matterReadPolicy, …). Proves matter.read resolves against
 * real edges (admin bypass, family-with-guardianship allow, staff caseload,
 * revocation denies) and that it's fail-closed without edges.
 */
import { describe, it, expect } from "vitest";
import { coreServices, createBackendPlugin, type AccessControlService, type Principal } from "@keystone/backend-plugin-api";
import { createBackend } from "@keystone/backend-defaults";
import { DirectoryPredicate } from "@keystone/plugin-directory-common";
import { directoryServiceFactory, directoryServiceRef, type DirectoryService } from "@keystone/plugin-directory-backend";
import { matterReadPolicy } from "@keystone/plugin-matter-common";
import { matterServiceFactory, matterServiceRef, type MatterService } from "./index.js";

const base = { backend: { port: 0, database: { path: ":memory:" } } };

describe("matter.read — boot + directory edges + accessControl (integration)", () => {
  it("enforces the caseload gate against real edges", async () => {
    let matter: MatterService | undefined;
    let dir: DirectoryService | undefined;
    let ac: AccessControlService | undefined;
    const probe = createBackendPlugin({
      pluginId: "probe",
      register(reg) {
        reg.registerInit({
          deps: {
            matter: matterServiceRef,
            directory: directoryServiceRef,
            accessControl: coreServices.accessControl,
          },
          init({ matter: m, directory, accessControl }) {
            matter = m;
            dir = directory;
            ac = accessControl;
          },
        });
      },
    });

    const backend = createBackend({ config: base });
    backend.add(matterServiceFactory);
    backend.add(directoryServiceFactory);
    backend.add(probe);
    try {
      await backend.start();
      matter!.createMatter({ id: "m-9", type: "iep", title: "Sam Q." });

      // canRead: load the principal's active edges, then enforce matter.read.
      const canRead = (p: Principal) => ac!.canPerform(matterReadPolicy, { matterId: "m-9" }, p, dir!.edgesForSubject(p.id)).allowed;

      const admin: Principal = { id: "avery", kind: "administrator" };
      const pat: Principal = { id: "pat", kind: "family" };
      const casey: Principal = { id: "casey", kind: "case_manager" };

      expect(canRead(admin)).toBe(true); // bypass, no edge
      expect(canRead(pat)).toBe(false); // family, no guardianship yet
      expect(canRead(casey)).toBe(false); // staff, not on the caseload

      // Fail-closed THROUGH the wiring: a surface that forgets to load edges
      // (passes undefined) must deny, not grant — the real-world fail-open risk.
      expect(ac!.canPerform(matterReadPolicy, { matterId: "m-9" }, pat, undefined).allowed).toBe(false);

      dir!.addEdge({ predicate: DirectoryPredicate.GUARDIAN_OF, subject: "pat", object: "m-9" });
      dir!.addEdge({ predicate: DirectoryPredicate.CASE_MANAGES, subject: "casey", object: "m-9" });
      expect(canRead(pat)).toBe(true); // guardian now reads
      expect(canRead(casey)).toBe(true); // case manager now reads

      // Guardianship of a DIFFERENT matter doesn't grant this one.
      expect(ac!.canPerform(matterReadPolicy, { matterId: "m-OTHER" }, pat, dir!.edgesForSubject("pat")).allowed).toBe(false);

      // Revoke the guardianship → denied again (temporal).
      dir!.endEdge(DirectoryPredicate.GUARDIAN_OF, "pat", "m-9");
      expect(canRead(pat)).toBe(false);
    } finally {
      await backend.stop();
    }
  });
});
