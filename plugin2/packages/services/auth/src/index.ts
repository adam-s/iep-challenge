/**
 * @plugin/service-auth — the host's auth surface.
 *
 * Bundles Backstage's Auth + HttpAuth + UserInfo into one service:
 * "who is calling this request?". The framework treats auth as
 * pluggable infrastructure — dev mode reads a cookie, prod mode
 * verifies a real identity-provider token; both implement the same
 * `AuthService` interface so consumers (server actions, route
 * guards, the persona switcher UI) never branch on mode.
 *
 * Phase 1 ships:
 *   - The `AuthService` interface
 *   - `DevPersonaSwitcher` — cookie-based: reads the `viewerId` cookie
 *     and returns the Persona (the same pattern packages/view's
 *     resolveViewer uses on the read side)
 *   - `Persona` type — `{ id, kind, displayName }`
 *
 * D-0019 fork (logged in DECISIONS): signed vs. plain cookie for
 * dev. Plain cookie picked — matches existing pattern; signing is
 * a Phase-9 hardening that swaps the impl without changing the
 * interface.
 */

import type { Persona } from "@plugin/core";

export interface AuthRequest {
  readonly cookies: { get(name: string): { value: string } | undefined };
}

export interface AuthService {
   
  getCurrentPersona(req: AuthRequest): Promise<Persona | null>;
   
  requirePersona(req: AuthRequest): Promise<Persona>;
   
  listAvailablePersonas(): Promise<readonly Persona[]>;
   
  buildPersonaCookieValue(personaId: string): string;
   
  readonly cookieName: string;
}

export interface DirectoryProvider {
  list(): readonly Persona[];
  getById(id: string): Persona | undefined;
}

export class DevPersonaSwitcher implements AuthService {
  readonly cookieName: string;
  readonly #provider: DirectoryProvider;

  constructor(args: {
    provider: DirectoryProvider;
    cookieName?: string;
  }) {
    this.cookieName = args.cookieName ?? "viewerId";
    this.#provider = args.provider;
  }

  static fromArray(
    personas: readonly Persona[],
    opts: { cookieName?: string } = {},
  ): DevPersonaSwitcher {
    return new DevPersonaSwitcher({
      provider: {
        list: () => personas,
        getById: (id) => personas.find((p) => p.id === id),
      },
      ...(opts.cookieName !== undefined ? { cookieName: opts.cookieName } : {}),
    });
  }

  async getCurrentPersona(req: AuthRequest): Promise<Persona | null> {
    const cookie = req.cookies.get(this.cookieName);
    if (cookie === undefined) return null;
    return this.#provider.getById(cookie.value) ?? null;
  }

  async requirePersona(req: AuthRequest): Promise<Persona> {
    const p = await this.getCurrentPersona(req);
    if (p === null) {
      throw new Error(
        `DevPersonaSwitcher.requirePersona: no "${this.cookieName}" cookie or directory id; visit /admin/persona to pick a persona`,
      );
    }
    return p;
  }

  async listAvailablePersonas(): Promise<readonly Persona[]> {
    return this.#provider.list();
  }

  buildPersonaCookieValue(personaId: string): string {
    if (this.#provider.getById(personaId) === undefined) {
      throw new Error(
        `DevPersonaSwitcher.buildPersonaCookieValue: unknown persona "${personaId}"; known: ${this.#provider
          .list()
          .map((p) => p.id)
          .join(", ")}`,
      );
    }
    return personaId;
  }
}
