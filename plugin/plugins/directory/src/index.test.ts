/**
 * @plugin/plugin-directory — iter 71 contract tests.
 *
 * The directory plugin gained a runtime-writable layer in iter 71:
 * a Drizzle table + the `addPerson` server action + a union read on
 * the directoryApi.list(). These tests pin the seam end-to-end —
 * activate, contribute, run the action against the test host, read
 * the union, fail the admin gate when the caller's persona is not
 * administrator.
 *
 * The admin-only check lives inline in the handler (the first such
 * inline persona-kind check in the plugin tree; see actions.ts). We
 * exercise both branches — pass when the active persona is
 * `administrator`, fail otherwise.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { createTestHost } from "@plugin/runtime";
import { definePlugin, identityApiRef, type Persona } from "@plugin/core";
import directoryPlugin, { directoryApiRef, addPersonActionRef } from "./index.js";
import type { AddPersonInput, AddPersonOutput } from "./apiRefs.js";

/** Spec-conformant identity stub. Returns `persona` from getActivePersona;
 *  listAvailablePersonas is a stable single-entry list (the tests don't
 *  exercise it but the IdentityApi shape requires it). */
function makeIdentityProviderPlugin(persona: Persona | undefined) {
  return definePlugin({
    id: "test-identity",
    version: "0.0.0",
    contributes: { apiRefs: [identityApiRef] },
    activate(ctx) {
      ctx.api.register(identityApiRef, {
        getActivePersona: () => Promise.resolve(persona),
        listAvailablePersonas: () =>
          Promise.resolve(persona !== undefined ? [persona] : []),
      });
    },
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("@plugin/plugin-directory — iter 71 admin-write contract", () => {
  it("manifest declares the addPerson action, table, audit emitter, and optionalConsumes identity", () => {
    expect(directoryPlugin.id).toBe("directory");
    expect(
      Object.keys(directoryPlugin.contributes.serverActions ?? {}),
    ).toEqual(["addPerson"]);
    expect(
      Object.keys(directoryPlugin.contributes.tables ?? {}),
    ).toEqual(["addedPersons"]);
    expect(directoryPlugin.contributes.auditEmitters).toContain(
      "directory.person_added",
    );
    expect(
      directoryPlugin.optionalConsumes?.map((r) => r.id),
    ).toContain(identityApiRef.id);
  });

  it("addPerson registers the addedPersons table under directory_added_persons", async () => {
    const { host } = await createTestHost({
      plugins: [directoryPlugin],
      layers: [["federal", { directory: [] }]],
    });
    expect(host.tableRegistry.has("directory_added_persons")).toBe(true);
    expect(host.serverActionRegistry.has("directory.addPerson")).toBe(true);
  });

  it("addPerson handler inserts and the union list() returns YAML seed + the new person", async () => {
    const identity = makeIdentityProviderPlugin({
      id: "adm1",
      kind: "administrator",
      displayName: "Avery Singh",
    });
    const { host } = await createTestHost({
      plugins: [identity, directoryPlugin],
      layers: [
        [
          "federal",
          {
            directory: [
              { id: "seed1", kind: "case_manager", displayName: "Seed One" },
            ],
          },
        ],
      ],
    });
    const before = host.apiRegistry.get(directoryApiRef).list();
    expect(before.map((p) => p.id)).toEqual(["seed1"]);

    const result = await host.serverActionRegistry.run<AddPersonOutput>(
      "directory.addPerson",
      {
        id: "added1",
        kind: "special_ed_teacher",
        displayName: "Sam Davies",
      } satisfies AddPersonInput,
      { actor: "adm1" },
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.id).toBe("added1");
      expect(result.value.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    }

    const after = host.apiRegistry.get(directoryApiRef).list();
    expect(after.map((p) => p.id).sort()).toEqual(["added1", "seed1"]);
    const added = after.find((p) => p.id === "added1");
    expect(added).toEqual({
      id: "added1",
      kind: "special_ed_teacher",
      displayName: "Sam Davies",
    });
  });

  it("addPerson refuses non-administrator callers (defense-in-depth handler check)", async () => {
    const identity = makeIdentityProviderPlugin({
      id: "cm1",
      kind: "case_manager",
      displayName: "Casey Liu",
    });
    const { host } = await createTestHost({
      plugins: [identity, directoryPlugin],
      layers: [["federal", { directory: [] }]],
    });
    const result = await host.serverActionRegistry.run<AddPersonOutput>(
      "directory.addPerson",
      { id: "x", kind: "family", displayName: "x" } satisfies AddPersonInput,
      { actor: "cm1" },
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("only administrators");
    }
  });

  it("addPerson refuses when the identity api is not registered at all", async () => {
    // No identity provider plugin → ctx.api.getOptional(identityApiRef)
    // returns undefined and the handler throws the explicit
    // "identity api not registered" message.
    const { host } = await createTestHost({
      plugins: [directoryPlugin],
      layers: [["federal", { directory: [] }]],
    });
    const result = await host.serverActionRegistry.run<AddPersonOutput>(
      "directory.addPerson",
      { id: "x", kind: "family", displayName: "x" } satisfies AddPersonInput,
      { actor: "unknown" },
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("identity api not registered");
    }
  });

  it("getById searches both YAML seed and the runtime table", async () => {
    const identity = makeIdentityProviderPlugin({
      id: "adm1",
      kind: "administrator",
      displayName: "Avery Singh",
    });
    const { host } = await createTestHost({
      plugins: [identity, directoryPlugin],
      layers: [
        [
          "federal",
          {
            directory: [
              { id: "seed1", kind: "case_manager", displayName: "Seed One" },
            ],
          },
        ],
      ],
    });
    await host.serverActionRegistry.run(
      "directory.addPerson",
      { id: "added1", kind: "family", displayName: "Family One" },
      { actor: "adm1" },
    );
    const api = host.apiRegistry.get(directoryApiRef);
    expect(api.getById("seed1")?.displayName).toBe("Seed One");
    expect(api.getById("added1")?.displayName).toBe("Family One");
    expect(api.getById("missing")).toBeUndefined();
  });

  it("emits a begin + success audit pair on addPerson success", async () => {
    const identity = makeIdentityProviderPlugin({
      id: "adm1",
      kind: "administrator",
      displayName: "Avery Singh",
    });
    const { host } = await createTestHost({
      plugins: [identity, directoryPlugin],
      layers: [["federal", { directory: [] }]],
    });
    await host.serverActionRegistry.run(
      "directory.addPerson",
      { id: "added1", kind: "evaluator", displayName: "Eval One" },
      { actor: "adm1" },
    );
    const records = host.auditor.writer.drain();
    expect(records.map((r) => r.outcome)).toEqual(["begin", "success"]);
    expect(records[0]?.eventId).toBe("directory.person_added");
    expect(records[0]?.pluginId).toBe("directory");
    expect(records[0]?.meta?.["id"]).toBe("added1");
    expect(records[0]?.meta?.["kind"]).toBe("evaluator");
  });

  it("addPerson rejects bad input (missing displayName)", async () => {
    const identity = makeIdentityProviderPlugin({
      id: "adm1",
      kind: "administrator",
      displayName: "Avery Singh",
    });
    const { host } = await createTestHost({
      plugins: [identity, directoryPlugin],
      layers: [["federal", { directory: [] }]],
    });
    const result = await host.serverActionRegistry.run(
      "directory.addPerson",
      { id: "x", kind: "family", displayName: "" },
      { actor: "adm1" },
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("input validation failed");
      expect(result.error).toContain("displayName");
    }
  });

  it("addPerson rejects an unknown persona kind", async () => {
    const identity = makeIdentityProviderPlugin({
      id: "adm1",
      kind: "administrator",
      displayName: "Avery Singh",
    });
    const { host } = await createTestHost({
      plugins: [identity, directoryPlugin],
      layers: [["federal", { directory: [] }]],
    });
    const result = await host.serverActionRegistry.run(
      "directory.addPerson",
      { id: "x", kind: "wizard", displayName: "Merlin" },
      { actor: "adm1" },
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("input.kind must be one of");
    }
  });

  it("the addPersonActionRef qualified name matches the registry entry", () => {
    expect(addPersonActionRef.id).toBe("directory.addPerson");
  });
});
