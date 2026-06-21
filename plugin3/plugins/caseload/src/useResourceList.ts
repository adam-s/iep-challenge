/**
 * useResourceList — the entity-agnostic data engine behind a paged CRUD surface
 * (the "EntityStorage" half of the Drupal-style split). Given a scope key, a
 * paged `list` fetcher, and `create`/`update` mutators, it wires the React Query
 * seams every CRUD list repeats: a page-keyed query with `keepPreviousData` for
 * smooth paging, and mutations that invalidate the whole scope on success.
 *
 * Plugin-agnostic (only `@tanstack/react-query`) — currently consumed by
 * `usePeople`. Promote to a shared frontend package when a 2nd plugin needs it
 * (rule of three); the seam is intentionally that small.
 */
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query";

export interface ResourceListConfig<TPage, TCreate, TUpdate, TCreateRes, TUpdateRes> {
  /** The query-cache scope invalidated on every mutation (page coords are appended). */
  readonly scopeKey: readonly unknown[];
  readonly page: number;
  readonly pageSize: number;
  readonly list: (page: number, pageSize: number) => Promise<TPage>;
  readonly create: (input: TCreate) => Promise<TCreateRes>;
  readonly update: (input: TUpdate) => Promise<TUpdateRes>;
}

export interface ResourceList<TPage, TCreate, TUpdate, TCreateRes, TUpdateRes> {
  readonly list: UseQueryResult<TPage>;
  readonly create: UseMutationResult<TCreateRes, Error, TCreate>;
  readonly update: UseMutationResult<TUpdateRes, Error, TUpdate>;
}

export function useResourceList<TPage, TCreate, TUpdate, TCreateRes = unknown, TUpdateRes = unknown>(
  cfg: ResourceListConfig<TPage, TCreate, TUpdate, TCreateRes, TUpdateRes>,
): ResourceList<TPage, TCreate, TUpdate, TCreateRes, TUpdateRes> {
  const queryClient = useQueryClient();
  const invalidate = (): void => void queryClient.invalidateQueries({ queryKey: cfg.scopeKey });

  const list = useQuery({
    queryKey: [...cfg.scopeKey, cfg.page, cfg.pageSize],
    queryFn: () => cfg.list(cfg.page, cfg.pageSize),
    placeholderData: keepPreviousData,
  });
  const create = useMutation({ mutationFn: cfg.create, onSuccess: invalidate });
  const update = useMutation({ mutationFn: cfg.update, onSuccess: invalidate });

  return { list, create, update };
}
