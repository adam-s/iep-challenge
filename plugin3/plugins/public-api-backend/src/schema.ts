/**
 * The `public_api_tokens` table — bearer credentials for the open read API.
 * Only a SHA-256 hash of the secret is stored (issuance returns the secret
 * exactly once; a leaked database row cannot be replayed as a token). Each
 * token is bound to a directory PERSON (`person_id`) — the request acts as
 * that person under the normal rights policies; revocation is a stamp, never
 * a delete (the credential record is history).
 */
import { index, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const publicApiTokens = sqliteTable(
  "public_api_tokens",
  {
    id: text("id").primaryKey(),
    tokenHash: text("token_hash").notNull(),
    personId: text("person_id").notNull(),
    label: text("label").notNull(),
    createdBy: text("created_by").notNull(),
    createdAt: text("created_at").notNull(),
    expiresAt: text("expires_at").notNull(),
    revokedAt: text("revoked_at"),
    lastUsedAt: text("last_used_at"),
  },
  (t) => ({
    // The per-request lookup: hash → row.
    byHash: index("idx_public_api_tokens_by_hash").on(t.tokenHash),
  }),
);

export const publicApiSchemaTables = { publicApiTokens };
