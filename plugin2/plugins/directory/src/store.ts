/**
 * Directory write store — backs the framework-gated directory actions.
 *
 * Bind-on-activate pattern: `activate()` builds the store over the
 * shared db client and calls `bindDirectoryStore(store)`. Action
 * handlers reach it via `getDirectoryStore()` at call time. A plugin
 * cannot consume its own ApiRef (self-loop in the activation graph),
 * so this module-level singleton is the canonical seam.
 *
 * Persons (addedPersons table) and edges (directoryEdges table) live
 * side by side. Edge operations are polymorphic by `predicate` — one
 * write path regardless of relationship kind.
 */
import { and, eq } from "drizzle-orm";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import type { PersonaKind } from "@plugin/core";
import { hmrSingleton } from "@plugin/runtime";
import { addedPersons, directoryEdges } from "./tables.js";
import type { MatterEdgeKind, Party } from "./types.js";

export interface AddPersonInput {
  readonly id: string;
  readonly displayName: string;
  readonly kind: PersonaKind;
  readonly role: string;
  readonly initials: string;
  readonly createdByPartyId: string;
}

export interface StoredPerson extends Party {
  readonly createdAt: string;
  readonly createdByPartyId: string;
}

export interface ChangeKindInput {
  readonly partyId: string;
  readonly newKind: PersonaKind;
}

export interface UpdatePersonInput {
  readonly partyId: string;
  readonly displayName?: string;
  readonly role?: string;
  readonly initials?: string;
}

 
export const PREDICATE_BY_EDGE_KIND: Readonly<Record<MatterEdgeKind, string>> = {
  case_manager: "directory.CASE_MANAGES",
  family: "directory.GUARDIAN_OF",
  teacher: "directory.TEACHES",
  student: "directory.IS_STUDENT",
  evaluator: "directory.EVALUATES",
};

export interface EdgeRef {
  readonly partyId: string;
  readonly matterId: string;
  readonly predicate: string;
}

export interface AddEdgeInput extends EdgeRef {
  readonly id: string;
  readonly startAt?: string;
  readonly endAt?: string;
  readonly grantedBy?: string;
}

export interface EndEdgeInput extends EdgeRef {
   
  readonly atTime?: string;
}

export interface StoredEdge {
  readonly id: string;
  readonly predicate: string;
  readonly personId: string;
  readonly studentId: string;
  readonly startAt: string | null;
  readonly endAt: string | null;
  readonly grantedBy: string | null;
}

export interface DirectoryStore {
  
  addPerson(input: AddPersonInput): StoredPerson;
  listAddedPersons(): readonly StoredPerson[];
  getById(id: string): StoredPerson | undefined;
  changeKind(input: ChangeKindInput): StoredPerson;
   
  updatePerson(input: UpdatePersonInput): StoredPerson;

   
  addEdge(input: AddEdgeInput): void;
   
  endEdge(input: EndEdgeInput): number;
   
  listEdgesForMatter(
    matterId: string,
    predicates?: readonly string[],
  ): readonly StoredEdge[];
   
  listEdgesForParty(
    partyId: string,
    predicates?: readonly string[],
  ): readonly StoredEdge[];
}

function isActiveEdge(end: string | null, now: number): boolean {
  if (end === null) return true;
  const t = Date.parse(end);
  return Number.isNaN(t) || t > now;
}

export function makeDirectoryStore(
  db: BetterSQLite3Database,
): DirectoryStore {
  function findEdges(ref: EdgeRef): readonly StoredEdge[] {
    return db
      .select()
      .from(directoryEdges)
      .where(
        and(
          eq(directoryEdges.predicate, ref.predicate),
          eq(directoryEdges.personId, ref.partyId),
          eq(directoryEdges.studentId, ref.matterId),
        ),
      )
      .all();
  }

  return {
    addPerson(input) {
      const createdAt = new Date().toISOString();
      const existing = db
        .select()
        .from(addedPersons)
        .where(eq(addedPersons.id, input.id))
        .all();
      if (existing.length > 0) {
        throw new Error(
          `directory.addPerson: a party with id "${input.id}" already exists`,
        );
      }
      db.insert(addedPersons)
        .values({
          id: input.id,
          displayName: input.displayName,
          kind: input.kind,
          role: input.role,
          initials: input.initials,
          createdAt,
          createdByPartyId: input.createdByPartyId,
        })
        .run();
      return toStoredPerson({
        id: input.id,
        displayName: input.displayName,
        kind: input.kind,
        role: input.role,
        initials: input.initials,
        createdAt,
        createdByPartyId: input.createdByPartyId,
      });
    },
    listAddedPersons() {
      return db.select().from(addedPersons).all().map(toStoredPerson);
    },
    getById(id) {
      const r = db
        .select()
        .from(addedPersons)
        .where(eq(addedPersons.id, id))
        .all()[0];
      return r === undefined ? undefined : toStoredPerson(r);
    },
    changeKind(input) {
      const r = db
        .select()
        .from(addedPersons)
        .where(eq(addedPersons.id, input.partyId))
        .all()[0];
      if (r === undefined) {
        throw new Error(
          `directory.changeKind: party "${input.partyId}" is not a runtime-added person (seed parties live in TypeScript / layered config; layered config in Phase E moves them all to YAML)`,
        );
      }
      db.update(addedPersons)
        .set({ kind: input.newKind })
        .where(eq(addedPersons.id, input.partyId))
        .run();
      return toStoredPerson({ ...r, kind: input.newKind });
    },
    updatePerson(input) {
      const r = db
        .select()
        .from(addedPersons)
        .where(eq(addedPersons.id, input.partyId))
        .all()[0];
      if (r === undefined) {
        throw new Error(
          `directory.updatePerson: party "${input.partyId}" is not a runtime-added person (seed parties live in TypeScript / layered config)`,
        );
      }

      const updates: Record<string, string> = {};
      if (input.displayName !== undefined) updates["display_name"] = input.displayName;
      if (input.role !== undefined) updates["role"] = input.role;
      if (input.initials !== undefined) updates["initials"] = input.initials;
      if (Object.keys(updates).length === 0) {

        return toStoredPerson(r);
      }
      db.update(addedPersons)
        .set({
          ...(input.displayName !== undefined
            ? { displayName: input.displayName }
            : {}),
          ...(input.role !== undefined ? { role: input.role } : {}),
          ...(input.initials !== undefined ? { initials: input.initials } : {}),
        })
        .where(eq(addedPersons.id, input.partyId))
        .run();
      return toStoredPerson({
        ...r,
        displayName: input.displayName ?? r.displayName,
        role: input.role ?? r.role,
        initials: input.initials ?? r.initials,
      });
    },

    addEdge(input) {
      const now = Date.now();
      const active = findEdges(input).filter((r) => isActiveEdge(r.endAt, now));
      if (active.length > 0) {
        throw new Error(
          `directory.addEdge: an active "${input.predicate}" edge already exists from "${input.partyId}" to "${input.matterId}" — end it first`,
        );
      }
      db.insert(directoryEdges)
        .values({
          id: input.id,
          predicate: input.predicate,
          personId: input.partyId,
          studentId: input.matterId,
          startAt: input.startAt ?? null,
          endAt: input.endAt ?? null,
          grantedBy: input.grantedBy ?? null,
        })
        .run();
    },
    endEdge(input) {
      const now = Date.now();
      const active = findEdges(input).filter((r) => isActiveEdge(r.endAt, now));
      if (active.length === 0) return 0;
      const atTime = input.atTime ?? new Date().toISOString();
      for (const row of active) {
        db.update(directoryEdges)
          .set({ endAt: atTime })
          .where(eq(directoryEdges.id, row.id))
          .run();
      }
      return active.length;
    },
    listEdgesForMatter(matterId, predicates) {
      const rows = db
        .select()
        .from(directoryEdges)
        .where(eq(directoryEdges.studentId, matterId))
        .all();
      if (predicates === undefined || predicates.length === 0) return rows;
      const allow = new Set(predicates);
      return rows.filter((r) => allow.has(r.predicate));
    },
    listEdgesForParty(partyId, predicates) {
      const rows = db
        .select()
        .from(directoryEdges)
        .where(eq(directoryEdges.personId, partyId))
        .all();
      if (predicates === undefined || predicates.length === 0) return rows;
      const allow = new Set(predicates);
      return rows.filter((r) => allow.has(r.predicate));
    },
  };
}

const NON_PERSONA_CAPABLE_KINDS: ReadonlySet<PersonaKind> = new Set([
  "student",
  "system",
]);

function toStoredPerson(r: {
  id: string;
  displayName: string;
  kind: string;
  role: string;
  initials: string;
  createdAt: string;
  createdByPartyId: string;
}): StoredPerson {
  const kind = r.kind as PersonaKind;
  return {
    id: r.id,
    displayName: r.displayName,
    kind,
    role: r.role,
    initials: r.initials,
    personaCapable: !NON_PERSONA_CAPABLE_KINDS.has(kind),
    createdAt: r.createdAt,
    createdByPartyId: r.createdByPartyId,
  };
}

// HMR-safe slot — pinned on globalThis via hmrSingleton so the
// bind-on-activate seam survives Next.js bundling each "use server"
// boundary with its own copy of this module. See CLAUDE.md
// "patterns learned the hard way" — module-scope singletons leak
// under HMR.
interface DirectoryStoreSlot {
  bound: DirectoryStore | undefined;
}
const slot = hmrSingleton<DirectoryStoreSlot>(
  "plugin-directory.store",
  () => ({ bound: undefined }),
);

export function bindDirectoryStore(store: DirectoryStore): void {
  slot.read().bound = store;
}

export function getDirectoryStore(): DirectoryStore {
  const bound = slot.read().bound;
  if (bound === undefined) {
    throw new Error(
      "directory: store not bound — plugin activate() must call bindDirectoryStore(makeDirectoryStore(db))",
    );
  }
  return bound;
}
