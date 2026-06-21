import { definePlugin } from "@plugin/core";
import { matterApiRef } from "@plugin/matter";
import { breadcrumbApiRef } from "@plugin/plugin-breadcrumb";
import { iepConfigApiRef } from "@plugin/plugin-iep";
import { applySqliteSchema } from "@plugin/runtime";
import type { Persona } from "@plugin/core";
import { NavItemBlueprint, PageBlueprint } from "@plugin/ui";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import {
  addPersonAction,
  addStudentAction,
  attachToMatterAction,
  changeKindAction,
  detachFromMatterAction,
  grantEdgeAction,
  revokeEdgeAction,
  updatePersonAction,
} from "./actions.js";
import { AddPersonPage } from "./AddPersonPage.js";
import { directoryApiRef } from "./apiRefs.js";
import { EditPersonPage } from "./EditPersonPage.js";
import { PeopleIcon } from "./icons/PeopleIcon.js";
import { PeopleListPage } from "./PeopleListPage.js";
import { PersonProfilePage } from "./PersonProfilePage.js";
import {
  directorySection,
  type DirectoryConfig,
} from "./configSchema.js";
import { SEED_PARTIES } from "./seed.js";
import { seedRelationships } from "./seed-relationships.js";
import {
  bindDirectoryStore,
  makeDirectoryStore,
  PREDICATE_BY_EDGE_KIND,
} from "./store.js";
import {
  directoryTables,
  directoryTableContribution,
} from "./tables.js";
import type { DirectoryApi, Party } from "./types.js";

const directoryPlugin = definePlugin({
  id: "directory",
  version: "0.0.0",
  consumes: [breadcrumbApiRef, matterApiRef, iepConfigApiRef],
  contributes: {
    apiRefs: [directoryApiRef],
    tables: directoryTableContribution,
    sections: { directory: directorySection },
    accessControl: {
      personaKinds: [
        { id: "case_manager", description: "IEP case manager (Casey)" },
        { id: "special_ed_teacher", description: "Special-ed teacher (Sam)" },
        { id: "gen_ed_teacher", description: "General-ed teacher" },
        { id: "related_service_provider", description: "Related service provider (OT, PT, speech)" },
        { id: "family", description: "Parent or guardian (Pat)" },
        { id: "student", description: "Student (at age of majority)" },
        { id: "administrator", description: "District / school administrator (Avery)" },
        { id: "evaluator", description: "School psychologist / evaluator (Priya)" },
        { id: "auditor", description: "Compliance auditor (read-only)" },
        {
          id: "system",
          description:
            "Non-impersonatable system actor — authors cron-fired notices, ingestion-worker messages, AI-generated drafts (party-system).",
        },
      ],
      nodeKinds: [
        { id: "party", description: "A person — parent, teacher, evaluator, student" },
        {
          id: "student",
          description:
            "A student record. Resolves to a Matter.id when the matter is type=student.",
        },
      ],
      predicates: [
        {
          id: "directory.CASE_MANAGES",
          subjectKind: "party",
          objectKind: "student",
          temporal: true,
          description:
            "The party is the IEP case manager for the student (stable across IEPs).",
        },
        {
          id: "directory.GUARDIAN_OF",
          subjectKind: "party",
          objectKind: "student",
          temporal: true,
          description:
            "The party is a legal guardian / parent of the student. FERPA §99.10 access basis.",
        },
        {
          id: "directory.TEACHES",
          subjectKind: "party",
          objectKind: "student",
          temporal: true,
          description:
            "The party is one of the student's teachers (sped or gen-ed) for the current school year.",
        },
        {
          id: "directory.EVALUATES",
          subjectKind: "party",
          objectKind: "student",
          temporal: true,
          description:
            "The party is the school psychologist / evaluator assigned to this student's evaluation cycle.",
        },
        {
          id: "directory.IS_STUDENT",
          subjectKind: "party",
          objectKind: "student",
          temporal: true,
          description:
            "The party IS the student record (self-advocacy seam at age of majority).",
        },
      ],
      edgeProjections: [
        {
          predicate: { fromColumn: "predicate" },
          from: "directory_edges",
          subject: "personId",
          object: "studentId",
          validityStart: "startAt",
          validityEnd: "endAt",
        },
      ],
      policies: [
        {
          id: "directory.addPerson",
          floor: true,
          requires: {
            any: [
              { role: "administrator" },
              { role: "case_manager" },
            ],
          },
        },
        {
          id: "directory.attachToMatter",
          floor: true,
          requires: {
            any: [
              { role: "administrator" },
              {
                all: [
                  { role: "case_manager" },
                  {
                    edge: {
                      predicate: "directory.CASE_MANAGES",
                      subject: "$persona.id",
                      object: "$target.matterId",
                    },
                  },
                ],
              },
            ],
          },
        },
        {
          id: "directory.detachFromMatter",
          floor: true,
          requires: {
            any: [
              { role: "administrator" },
              {
                all: [
                  { role: "case_manager" },
                  {
                    edge: {
                      predicate: "directory.CASE_MANAGES",
                      subject: "$persona.id",
                      object: "$target.matterId",
                    },
                  },
                ],
              },
            ],
          },
        },
        {
          id: "directory.changeKind",
          floor: true,
          requires: {
            all: [
              { role: "administrator" },
              {
                not: {
                  equals: {
                    left: "$persona.id",
                    right: "$target.partyId",
                  },
                },
              },
            ],
          },
        },
        {
          id: "directory.grantEdge",
          floor: true,
          requires: { role: "administrator" },
        },
        {
          id: "directory.revokeEdge",
          floor: true,
          requires: { role: "administrator" },
        },
        {
          id: "directory.updatePerson",
          floor: true,
          requires: { role: "administrator" },
        },
        {
          id: "directory.addStudent",
          floor: true,
          requires: {
            any: [
              { role: "administrator" },
              { role: "case_manager" },
            ],
          },
        },
      ],
    },
    auditEmitters: [
      "directory.person_added",
      "directory.person_updated",
      "directory.student_added",
      "directory.matter_attached",
      "directory.matter_detached",
      "directory.kind_changed",
      "directory.edge_granted",
      "directory.edge_revoked",
    ],
    serverActions: {
      addPerson: addPersonAction,
      addStudent: addStudentAction,
      updatePerson: updatePersonAction,
      attachToMatter: attachToMatterAction,
      detachFromMatter: detachFromMatterAction,
      changeKind: changeKindAction,
      grantEdge: grantEdgeAction,
      revokeEdge: revokeEdgeAction,
    },
    extensions: [
      PageBlueprint.create({
        name: "people-list",
        path: "/people",
        title: "People",
        render: PeopleListPage,
      }),
      PageBlueprint.create({

        
        name: "person-new",
        path: "/people/new",
        title: "Add person",
        render: AddPersonPage,
      }),
      PageBlueprint.create({

        
        name: "person-edit",
        path: "/people/:partyId/edit",
        title: "Edit person",
        render: EditPersonPage,
      }),
      PageBlueprint.create({
        name: "person-profile",
        path: "/people/:partyId",
        title: "Person",
        render: PersonProfilePage,
      }),
      NavItemBlueprint.create({
        name: "nav-people",
        label: "People",
        href: "/people",
        order: 20,
        icon: PeopleIcon,
      }),
    ],
  },
  activate(ctx) {
    const db = ctx.db.client() as BetterSQLite3Database;

    

    applySqliteSchema(db, directoryTables);
    const { inserted } = seedRelationships(db);
    const store = makeDirectoryStore(db);
    bindDirectoryStore(store);
    const configured = (() => {
      try {
        const value = ctx.config.get<DirectoryConfig | undefined>("directory");
        if (value === undefined) return undefined;
        if (!Array.isArray(value.parties) || value.parties.length === 0) {
          return undefined;
        }
        return value.parties as readonly Party[];
      } catch {
        return undefined;
      }
    })();
    const seedSource: readonly Party[] = configured ?? SEED_PARTIES;
    const seedById = new Map<string, Party>(
      seedSource.map((p) => [p.id, p]),
    );
    const seedPersonas: readonly Persona[] = seedSource
      .filter((p) => p.personaCapable)
      .map(
        (p): Persona => ({
          id: p.id,
          kind: p.kind,
          displayName: p.displayName,
        }),
      );
    function listAllPersonas(): readonly Persona[] {
      const added = store
        .listAddedPersons()
        .filter((p) => p.personaCapable)
        .map(
          (p): Persona => ({
            id: p.id,
            kind: p.kind,
            displayName: p.displayName,
          }),
        );
      return [...seedPersonas, ...added];
    }

    

    // Stamp the seed-vs-runtime source on every Party the API returns,
    // so callers (e.g. EditPersonPage's editability gate) read it
    // straight off party.isSeed instead of guessing from personaCapable.
    const asSeed = (p: Party): Party => ({ ...p, isSeed: true });
    const asRuntime = (p: Party): Party => ({ ...p, isSeed: false });

    const api: DirectoryApi = {
      list: () => {
        const stored = store.listAddedPersons();
        if (stored.length === 0) return seedSource.map(asSeed);
        return [...seedSource.map(asSeed), ...stored.map(asRuntime)];
      },
      listPersonas: listAllPersonas,
      getById: (id) => {
        const seed = seedById.get(id);
        if (seed !== undefined) return asSeed(seed);
        const added = store.getById(id);
        return added === undefined ? undefined : asRuntime(added);
      },
      getByIds: (ids) => {
        // Query the added-persons store at most once, and only if some
        // id isn't a seed party — so an all-seed list stays 0 queries
        // (matching .map(getById) on seed ids) and a list with runtime-
        // added persons is 1 query instead of N. Input order preserved.
        let addedById: Map<string, Party> | undefined;
        if (ids.some((id) => !seedById.has(id))) {
          addedById = new Map(
            store.listAddedPersons().map((p) => [p.id, asRuntime(p)]),
          );
        }
        const out: Party[] = [];
        for (const id of ids) {
          const seed = seedById.get(id);
          const party = seed !== undefined ? asSeed(seed) : addedById?.get(id);
          if (party !== undefined) out.push(party);
        }
        return out;
      },
      listPartyIdsForMatter: (matterId, kinds) => {

        
        
        const predicates =
          kinds === undefined
            ? undefined
            : kinds.map((k) => PREDICATE_BY_EDGE_KIND[k]);
        const edges = store.listEdgesForMatter(matterId, predicates);
        return [...new Set(edges.map((e) => e.personId))].sort();
      },
      listEdgesForParty: (partyId, kinds) => {
        const predicates =
          kinds === undefined
            ? undefined
            : kinds.map((k) => PREDICATE_BY_EDGE_KIND[k]);
        return store.listEdgesForParty(partyId, predicates).map((e) => ({
          id: e.id,
          predicate: e.predicate,
          partyId: e.personId,
          matterId: e.studentId,
          startAt: e.startAt,
          endAt: e.endAt,
          grantedBy: e.grantedBy,
        }));
      },
    };
    ctx.api.register(directoryApiRef, api);
    const storedCount = store.listAddedPersons().length;
    const sourceLabel = configured !== undefined ? "config" : "seed-fallback";
    ctx.logger.info(
      `directory: activated (${String(seedSource.length)} parties from ${sourceLabel}, ${String(storedCount)} runtime-added, ${String(seedPersonas.length)} seed personas, ${String(inserted)} relationship edges seeded)`,
    );
  },
});

export default directoryPlugin;
export type { Party, DirectoryApi, MatterEdgeKind } from "./types.js";
export { directoryApiRef } from "./apiRefs.js";
export { directoryEdges } from "./tables.js";
export { PREDICATE_BY_EDGE_KIND } from "./store.js";
export { STAFF_DIRECTORY_TRUST } from "./staffTrust.js";
// Page selectors — exported so each directory surface's logic is testable
// headless and reusable without the page (component-logic-separation.md).
export { peopleListView, type PeopleListVM, type PersonRowVM } from "./peopleListViewModel.js";
export {
  personProfileView,
  type PersonProfileVM,
  type ProfileLinkRowVM,
} from "./personProfileViewModel.js";
export { addPersonView, type AddPersonPageVM } from "./addPersonViewModel.js";
export { editPersonView, type EditPersonPageVM } from "./editPersonViewModel.js";
