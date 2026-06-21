/**
 * Drizzle store for the directory plugin.
 *
 * Iter 71 (admin provisioning). The plugin was YAML-only until now;
 * this store backs runtime-added persons. The plugin's activate()
 * unions YAML config + this store when serving `directoryApi.list()`.
 *
 * Same DB-binding pattern as plugins/meetings/src/store.ts
 * (D-0042 / E.5): activate() calls bindDirectoryStoreDb(db); store
 * methods grab the bound db on demand via requireDb().
 */
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { hmrSingleton } from "@plugin/runtime";
import { addedPersons as addedPersonsTable } from "./tables.js";
import type { Person } from "./schema.js";

interface DbSlot {
  db: BetterSQLite3Database | undefined;
}

const slot = hmrSingleton<DbSlot>(
  "plugin-directory.store-db",
  () => ({ db: undefined }),
);

export function bindDirectoryStoreDb(db: BetterSQLite3Database): void {
  slot.read().db = db;
}

function requireDb(): BetterSQLite3Database {
  const db = slot.read().db;
  if (db === undefined) {
    throw new Error(
      "directory store: no SQLite client bound. Call bindDirectoryStoreDb(db) " +
        "from plugin activate() before invoking getDirectoryStore().",
    );
  }
  return db;
}

export interface DirectoryStore {
  addPerson(person: Person): void;
  listAddedPersons(): readonly Person[];
}

export function getDirectoryStore(): DirectoryStore {
  if (slot.read().db === undefined) {
    // Pre-bind null store so tests using beforeEach() don't blow up.
    return {
      addPerson() {
        throw new Error("directory store: db not bound");
      },
      listAddedPersons() {
        return [];
      },
    };
  }
  const db = requireDb();
  return {
    addPerson(person) {
      db.insert(addedPersonsTable)
        .values({
          id: person.id,
          kind: person.kind,
          displayName: person.displayName,
          createdAt: new Date().toISOString(),
        })
        .run();
    },
    listAddedPersons() {
      const rows = db.select().from(addedPersonsTable).all();
      return rows.map((r) => ({
        id: r.id,
        kind: r.kind as Person["kind"],
        displayName: r.displayName,
      }));
    },
  };
}
