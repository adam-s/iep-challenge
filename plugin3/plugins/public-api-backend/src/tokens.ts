/**
 * The token service — issuance, revocation, and per-request resolution of a
 * bearer secret to a normal rights Principal.
 *
 * The trust chain is deliberately short: secret → SHA-256 → stored hash →
 * directory person → Principal. There is NO token-side kind or scope to drift
 * — the persona kind is resolved LIVE from the directory on every request, so
 * deactivating a person (or a roster sync deactivating them) instantly kills
 * every token bound to them, and a kind correction applies to existing tokens
 * at once. Resolution fails closed: unknown hash, revoked row, missing person,
 * inactive person — all read as "no principal".
 */
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { and, desc, eq, isNull } from "drizzle-orm";
import type { DrizzleClient, Principal } from "@keystone/backend-plugin-api";
import type { DirectoryService } from "@keystone/plugin-directory-backend";
import { PUBLIC_TOKEN_PREFIX, type PublicApiTokenView } from "@keystone/plugin-public-api-common";
import { publicApiTokens } from "./schema.js";

export interface IssuedToken {
  readonly view: PublicApiTokenView;
  /** The secret — returned exactly ONCE; only its hash is stored. */
  readonly token: string;
}

export interface TokenService {
  /** Mint a token acting as `personId`, expiring at `expiresAt` (caller has already vetted the person). */
  issue(personId: string, label: string, createdBy: string, expiresAt: string): IssuedToken;
  /** Stamp `revokedAt` (idempotent); false when the token doesn't exist. */
  revoke(tokenId: string): boolean;
  /** All tokens, newest first (no secrets — they are unrecoverable by design). */
  list(): readonly PublicApiTokenView[];
  /** Resolve a presented secret to a Principal, or undefined (fail-closed). */
  resolve(rawToken: string): Principal | undefined;
}

const hashToken = (raw: string): string => createHash("sha256").update(raw, "utf8").digest("hex");

interface TokenRow {
  id: string;
  tokenHash: string;
  personId: string;
  label: string;
  createdBy: string;
  createdAt: string;
  expiresAt: string;
  revokedAt: string | null;
  lastUsedAt: string | null;
}

const toView = (r: TokenRow): PublicApiTokenView => ({
  id: r.id,
  personId: r.personId,
  label: r.label,
  createdBy: r.createdBy,
  createdAt: r.createdAt,
  expiresAt: r.expiresAt,
  revokedAt: r.revokedAt,
  lastUsedAt: r.lastUsedAt,
});

/** Don't restamp last_used_at more than once a minute (a poller must not turn every GET into a write). */
const LAST_USED_THROTTLE_MS = 60_000;

export function createTokenService(db: DrizzleClient, directory: DirectoryService): TokenService {
  return {
    issue(personId, label, createdBy, expiresAt) {
      // 32 random bytes — far beyond brute-force; base64url keeps it header-safe.
      const token = `${PUBLIC_TOKEN_PREFIX}${randomBytes(32).toString("base64url")}`;
      const now = new Date().toISOString();
      const row: TokenRow = {
        id: randomUUID(),
        tokenHash: hashToken(token),
        personId,
        label,
        createdBy,
        createdAt: now,
        expiresAt,
        revokedAt: null,
        lastUsedAt: null,
      };
      db.insert(publicApiTokens).values(row).run();
      return { view: toView(row), token };
    },

    revoke(tokenId) {
      const existing = db.select().from(publicApiTokens).where(eq(publicApiTokens.id, tokenId)).get();
      if (existing === undefined) return false;
      if (existing.revokedAt === null) {
        db.update(publicApiTokens)
          .set({ revokedAt: new Date().toISOString() })
          .where(eq(publicApiTokens.id, tokenId))
          .run();
      }
      return true;
    },

    list() {
      return db.select().from(publicApiTokens).orderBy(desc(publicApiTokens.createdAt)).all().map(toView);
    },

    resolve(rawToken) {
      if (!rawToken.startsWith(PUBLIC_TOKEN_PREFIX)) return undefined;
      const row = db
        .select()
        .from(publicApiTokens)
        .where(and(eq(publicApiTokens.tokenHash, hashToken(rawToken)), isNull(publicApiTokens.revokedAt)))
        .get();
      if (row === undefined) return undefined;
      const now = new Date();
      // Every token EXPIRES (the credential desk can't mint a forever-secret).
      if (row.expiresAt <= now.toISOString()) return undefined;
      const person = directory.getPerson(row.personId);
      // Live person check: a missing or DEACTIVATED person (manual or via a
      // roster sync) invalidates every token bound to them, immediately.
      if (person === undefined || !person.active) return undefined;
      if (row.lastUsedAt === null || now.getTime() - Date.parse(row.lastUsedAt) > LAST_USED_THROTTLE_MS) {
        db.update(publicApiTokens).set({ lastUsedAt: now.toISOString() }).where(eq(publicApiTokens.id, row.id)).run();
      }
      return { id: person.id, kind: person.kind };
    },
  };
}
