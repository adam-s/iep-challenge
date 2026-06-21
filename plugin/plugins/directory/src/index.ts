/**
 * @plugin/plugin-directory — the people directory used by the dev
 * persona switcher (and, post-Tranche 4, by every plugin that needs
 * to render someone's name).
 *
 * Contributes:
 *   - the `directory` config section (list of Person records — seed)
 *   - directoryApiRef with `list()` (union YAML + runtime-added) and
 *     `getById(id)`
 *   - the `directory_added_persons` Drizzle table (iter 71)
 *   - `addPerson` server action (iter 71, admin-only)
 *
 * Iter 71: the plugin was YAML-only; now it's also a write surface
 * for the admin-provisioning UI. The merged YAML config is still
 * loaded at activation time; runtime adds go through the addPerson
 * action + the directory_added_persons table. list() returns the
 * union; getById() searches both.
 */
import { applySqliteSchema } from "@plugin/runtime";
import { definePlugin, identityApiRef } from "@plugin/core";
import { NavItemBlueprint } from "@plugin/ui";
import { Contact } from "lucide-react";
import { Directory, type Person } from "./schema.js";
import { directoryApiRef } from "./apiRefs.js";
import { addedPersons as addedPersonsTable } from "./tables.js";
import { bindDirectoryStoreDb, getDirectoryStore } from "./store.js";
import { addPerson } from "./actions.js";

export { directoryApiRef };
export type { DirectoryApi } from "./apiRefs.js";
export { Directory, Person, PERSONA_KINDS } from "./schema.js";
export { addPerson } from "./actions.js";
export type { AddPersonInput, AddPersonOutput } from "./apiRefs.js";
export { addPersonActionRef } from "./apiRefs.js";

export default definePlugin({
  id: "directory",
  version: "0.0.0",
  contributes: {
    sections: {
      directory: Directory,
    },
    apiRefs: [directoryApiRef],
    tables: {
      addedPersons: addedPersonsTable,
    },
    serverActions: {
      addPerson,
    },
    auditEmitters: ["directory.person_added"],
    extensions: [
      NavItemBlueprint.create({
        name: "directory",
        href: "/admin/directory",
        label: "Directory",
        section: "System",
        order: 30,
        icon: Contact,
      }),
    ],
  },
  // Iter 71: addPerson action depends on identityApiRef to check
  // the caller's persona kind inside the handler. Declared as
  // optionalConsumes (not consumes) because identityApiRef is
  // host-registered post-activation by apps/host/src/boot.ts —
  // no plugin "contributes" it, so a `consumes` declaration would
  // fail the manifest validator at boot time. The action handler
  // never observes an absent identity in production (boot always
  // wires it); in test fixtures that skip the identity wiring,
  // the dep resolves to undefined and the handler throws.
  optionalConsumes: [identityApiRef],
  activate(ctx) {
    // Iter 71: bind the SQLite client + apply this plugin's schema
    // before any store query runs (D-0042 / E.5). Schema apply is
    // idempotent (CREATE TABLE IF NOT EXISTS) so this is safe to
    // re-run on a migrated db.
    const db = ctx.db.client() as Parameters<
      typeof bindDirectoryStoreDb
    >[0];
    applySqliteSchema(db, [addedPersonsTable]);
    bindDirectoryStoreDb(db);

    // YAML-seeded directory entries (the config layer).
    const merged = ctx.config.get<readonly Person[]>("directory");
    const seedPeople: readonly Person[] = Array.isArray(merged) ? merged : [];

    ctx.api.register(directoryApiRef, {
      list() {
        // Union YAML seed + runtime-added. The runtime table is
        // read at call time so the topbar switcher / participant
        // pickers refresh immediately after an admin adds someone.
        const added = getDirectoryStore().listAddedPersons();
        return [...seedPeople, ...added];
      },
      getById(id) {
        const fromSeed = seedPeople.find((p) => p.id === id);
        if (fromSeed !== undefined) return fromSeed;
        return getDirectoryStore()
          .listAddedPersons()
          .find((p) => p.id === id);
      },
    });
    ctx.logger.info(
      `directory: activated with ${String(seedPeople.length)} seeded people; runtime adds via addPerson`,
    );
  },
});
