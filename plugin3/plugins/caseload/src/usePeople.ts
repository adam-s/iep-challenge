/**
 * usePeople — the admin People registry, bound onto the generic `useResourceList`
 * engine (the only People-specific part is wiring the tRPC client's people
 * procedures + the per-persona scope key). Server-paged at the caller's page;
 * create/update invalidate the people scope so the visible page refetches. The
 * server is the authoritative gate (peopleAdminPolicy); this hook just drives the
 * typed client (people CRUD rides the caseload router — option A).
 */
import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";
import { useApi, useIdentity } from "@keystone/frontend-plugin-api";
import type { CreatePersonInput, PeoplePageView, Person, UpdatePersonInput } from "@keystone/plugin-caseload-common";
import { caseloadApiRef } from "./api.js";
import { useResourceList } from "./useResourceList.js";

export interface UsePeople {
  readonly people: UseQueryResult<PeoplePageView>;
  readonly create: UseMutationResult<Person, Error, CreatePersonInput>;
  readonly update: UseMutationResult<Person, Error, UpdatePersonInput>;
}

export function usePeople(page: number, pageSize = 25): UsePeople {
  const client = useApi(caseloadApiRef);
  const principal = useIdentity();

  const { list, create, update } = useResourceList<PeoplePageView, CreatePersonInput, UpdatePersonInput, Person, Person>({
    scopeKey: ["caseload", "people", principal.id],
    page,
    pageSize,
    list: (p, ps) => client.listPeople.query({ page: p, pageSize: ps }),
    create: (input) => client.createPerson.mutate(input),
    update: (input) => client.updatePerson.mutate(input),
  });

  return { people: list, create, update };
}
