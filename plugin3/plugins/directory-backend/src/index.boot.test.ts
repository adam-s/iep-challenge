/**
 * The FULL edge-enforcement chain over a real boot — the exact path matter.read
 * will use: a plugin injects BOTH directoryServiceRef + coreServices.accessControl,
 * loads the principal's active edges from the directory, and enforces an
 * edge-gated policy. Proves directory edges → rights edge() → accessControl all
 * compose, and that omitting the edges is fail-closed.
 */
import { describe, it, expect } from "vitest";
import {
  all,
  coreServices,
  createBackendPlugin,
  edge,
  kindIn,
  policy,
  principalId,
  target,
  type AccessControlService,
  type Principal,
} from "@keystone/backend-plugin-api";
import { createBackend } from "@keystone/backend-defaults";
import { DirectoryPredicate } from "@keystone/plugin-directory-common";
import { directoryServiceFactory, directoryServiceRef, type DirectoryService } from "./index.js";

const base = { backend: { port: 0, database: { path: ":memory:" } } };

// family may read a matter only with an active GUARDIAN_OF edge to it.
const matterRead = policy(
  "matter.read",
  all(kindIn("family"), edge(DirectoryPredicate.GUARDIAN_OF, principalId, target("matterId"))),
);
const pat: Principal = { id: "pat", kind: "family" };

describe("directory edge chain — boot + accessControl (integration)", () => {
  it("an edge granted via DirectoryService lets accessControl allow; without it, fail-closed", async () => {
    let dir: DirectoryService | undefined;
    let ac: AccessControlService | undefined;
    const probe = createBackendPlugin({
      pluginId: "probe",
      register(reg) {
        reg.registerInit({
          deps: { directory: directoryServiceRef, accessControl: coreServices.accessControl },
          init({ directory, accessControl }) {
            dir = directory;
            ac = accessControl;
          },
        });
      },
    });

    const backend = createBackend({ config: base });
    backend.add(directoryServiceFactory);
    backend.add(probe);
    try {
      await backend.start();

      // No edge yet → loading edges yields [] → DECIDED deny (NOT a grant).
      const noEdge = ac!.canPerform(matterRead, { matterId: "m-9" }, pat, dir!.edgesForSubject(pat.id));
      expect(noEdge.allowed).toBe(false);
      expect(noEdge.reason).not.toMatch(/undecidable/); // loaded-but-empty = a decided no

      // Omitting edges entirely → UNDECIDABLE, still fail-closed — and a DISTINCT
      // reason from the decided-no above (the distinction the rights layer makes).
      const omitted = ac!.canPerform(matterRead, { matterId: "m-9" }, pat);
      expect(omitted.allowed).toBe(false);
      expect(omitted.reason).toMatch(/undecidable/);

      // Grant the edge → loading edges now allows.
      dir!.addEdge({ predicate: DirectoryPredicate.GUARDIAN_OF, subject: "pat", object: "m-9" });
      const granted = ac!.canPerform(matterRead, { matterId: "m-9" }, pat, dir!.edgesForSubject(pat.id));
      expect(granted.allowed).toBe(true);

      // It only grants for the matter the edge points at.
      const other = ac!.canPerform(matterRead, { matterId: "m-OTHER" }, pat, dir!.edgesForSubject(pat.id));
      expect(other.allowed).toBe(false);

      // Revoke → deny again.
      dir!.endEdge(DirectoryPredicate.GUARDIAN_OF, "pat", "m-9");
      const revoked = ac!.canPerform(matterRead, { matterId: "m-9" }, pat, dir!.edgesForSubject(pat.id));
      expect(revoked.allowed).toBe(false);
    } finally {
      await backend.stop();
    }
  });

  it("two plugins share the one edge table (the source matter/document will inject)", async () => {
    let a: DirectoryService | undefined;
    let b: DirectoryService | undefined;
    const mk = (id: string, sink: (s: DirectoryService) => void) =>
      createBackendPlugin({
        pluginId: id,
        register(reg) {
          reg.registerInit({ deps: { directory: directoryServiceRef }, init: ({ directory }) => sink(directory) });
        },
      });
    const backend = createBackend({ config: base });
    backend.add(directoryServiceFactory);
    backend.add(mk("alpha", (s) => (a = s)));
    backend.add(mk("beta", (s) => (b = s)));
    try {
      await backend.start();
      a!.addEdge({ predicate: DirectoryPredicate.CASE_MANAGES, subject: "casey", object: "m-1" });
      expect(b!.hasEdge(DirectoryPredicate.CASE_MANAGES, "casey", "m-1")).toBe(true);
    } finally {
      await backend.stop();
    }
  });
});
