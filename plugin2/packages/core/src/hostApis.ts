/**
 * Canonical host-service ApiRefs (D-0039 §7).
 *
 * These are the host-bound services every plugin needs but no
 * plugin implements. The interfaces live here in `@plugin/core` so
 * plugins import the ref + interface from one place; the host
 * binds the implementation per request (request-scoped refs) or at
 * activation (singleton refs). Plugin code never reads cookies,
 * persona state, or other host-shaped data directly — it goes
 * through these refs.
 *
 * Adding a new canonical ref:
 *
 * 1. Declare the `<Name>Api` interface here.
 * 2. Declare `<name>ApiRef = createApiRef<<Name>Api>({ id })` here.
 * 3. Document the scope (singleton vs request) and the binder
 *    (which host file is responsible for `apiRegistry.register`).
 * 4. Export from `index.ts`.
 *
 * Plugin authors then consume via the four accessors (D-0039 §3):
 *
 *   await getServerApi(identityApiRef)        // server component
 *   useApi(identityApiRef)                     // client component
 *   ctx.api.get(identityApiRef)                // server action handler
 *   host.apiRegistry.get(identityApiRef)       // boot / tests
 */
import type { PersonaKind } from "@plugin/domain-rights";
import { createApiRef } from "./apiRef.js";

export type { PersonaKind };

export interface Persona {
  readonly id: string;
  readonly kind: PersonaKind;
  readonly displayName: string;
}

export interface IdentityApi {
   
  getActivePersona(): Promise<Persona | undefined>;
   
  listAvailablePersonas(): Promise<readonly Persona[]>;
}

export const identityApiRef = createApiRef<IdentityApi>({
  id: "core.identity",
});

 
export interface RequestContextApi {
  readonly pathname: string;
  readonly searchParams: URLSearchParams;
   
  cookie(name: string): string | undefined;
   
  header(name: string): string | undefined;
}

export const requestContextApiRef = createApiRef<RequestContextApi>({
  id: "core.requestContext",
});

 
export interface LoggerApi {
  info(message: string, fields?: Readonly<Record<string, unknown>>): void;
  warn(message: string, fields?: Readonly<Record<string, unknown>>): void;
  error(message: string, fields?: Readonly<Record<string, unknown>>): void;
  debug?(message: string, fields?: Readonly<Record<string, unknown>>): void;
}

export const loggerApiRef = createApiRef<LoggerApi>({
  id: "core.logger",
});
