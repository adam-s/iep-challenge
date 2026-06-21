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
 *   - `DevPersonaSwitcher` — cookie-based; mirrors the parent
 *     apps/messages/src/lib/viewer.ts pattern (read `viewerId`,
 *     return the Persona)
 *   - `Persona` type — `{ id, kind, displayName }`
 *
 * D-0019 fork (logged in DECISIONS): signed vs. plain cookie for
 * dev. Plain cookie picked — matches existing pattern; signing is
 * a Phase-9 hardening that swaps the impl without changing the
 * interface.
 */

/**
 * The known persona kinds. Mirrors
 * `@plugin/domain-rights`'s `PERSONA_KINDS` const and
 * `@plugin/core`'s `PersonaKind`. Source-of-truth lives in
 * `@plugin/domain-rights/src/enums.ts`; the three declarations
 * must stay in sync.
 *
 * Iter 1 (IEP product loop) expanded from 6 to 9 kinds.
 */
export type PersonaKind =
  | "case_manager"
  | "special_ed_teacher"
  | "gen_ed_teacher"
  | "related_service_provider"
  | "family"
  | "student"
  | "administrator"
  | "evaluator"
  | "auditor";

export interface Persona {
  readonly id: string;
  readonly kind: PersonaKind;
  readonly displayName: string;
}

/**
 * Minimal HTTP-request shape AuthService accepts. Decoupled from
 * Next so the same service can be used from a Node server, a test
 * harness, or any other context that has cookie-like state.
 */
export interface AuthRequest {
  readonly cookies: { get(name: string): { value: string } | undefined };
}

export interface AuthService {
  /** Resolve the persona for a request. Null if no valid identity. */
  getCurrentPersona(req: AuthRequest): Promise<Persona | null>;
  /** Same as getCurrentPersona but throws if null. */
  requirePersona(req: AuthRequest): Promise<Persona>;
  /** Return the available personas (for the switcher UI). */
  listAvailablePersonas(): Promise<readonly Persona[]>;
  /** Build a cookie value setting the request's persona to `personaId`. */
  buildPersonaCookieValue(personaId: string): string;
  /** Cookie name the service expects in `req.cookies`. */
  readonly cookieName: string;
}

/**
 * The directory source DevPersonaSwitcher reads from. The framework
 * implementation lives in @plugin/plugin-directory; the interface
 * here is the contract so the auth service doesn't depend on a
 * specific plugin package.
 */
export interface DirectoryProvider {
  list(): readonly Persona[];
  getById(id: string): Persona | undefined;
}

/**
 * Dev mode: trust the cookie. The persona id is the directory id;
 * the directory is provided by the host's composition root (which
 * typically wires `host.apiRegistry.get(directoryApiRef)` from
 * @plugin/plugin-directory).
 *
 * Per D-0017's discipline ("claims of enforcement can outpace the
 * code"): this implementation is honest about being unsigned. Don't
 * deploy it to prod without swapping in a verifying implementation.
 */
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

  /**
   * Convenience constructor that wraps an in-memory array as a
   * DirectoryProvider. Used by tests + bootstrap scenarios where a
   * plugin host isn't yet available.
   */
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
