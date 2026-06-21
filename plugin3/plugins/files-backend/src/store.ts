/**
 * The content-addressed blob store — the artifact layer's substrate. Bytes live
 * in SQLite keyed by their sha256 (dedup for free: re-uploading the same scan
 * stores one copy), transactional with the document row that carries them. The
 * SERVICE CONTRACT is the seam — an S3/disk implementation swaps in behind it
 * when blobs outgrow the database (same stance as the events bus / scheduler).
 */
import { createHash } from "node:crypto";
import { sql } from "drizzle-orm";
import { coreServices, createServiceFactory, createServiceRef } from "@keystone/backend-plugin-api";
import type { DatabaseService, DrizzleClient } from "@keystone/backend-plugin-api";

export interface StoredBlob {
  readonly sha256: string;
  readonly sizeBytes: number;
}

export interface BlobReadResult {
  readonly data: Buffer;
  readonly sizeBytes: number;
}

export interface FileStore {
  /** Store bytes (idempotent — content-addressed); returns the address. */
  put(data: Buffer): StoredBlob;
  /** Read bytes by address, or undefined. */
  get(sha256: string): BlobReadResult | undefined;
  has(sha256: string): boolean;
}

export function ensureBlobTables(db: DrizzleClient): void {
  db.run(
    sql`CREATE TABLE IF NOT EXISTS doc_blobs (
      sha256 TEXT PRIMARY KEY,
      data BLOB NOT NULL,
      size_bytes INTEGER NOT NULL,
      created_at TEXT NOT NULL
    )`,
  );
}

export function createFileStore(db: DrizzleClient): FileStore {
  return {
    put(data) {
      const sha256 = createHash("sha256").update(data).digest("hex");
      const existing = db.get<{ sha256: string }>(sql`SELECT sha256 FROM doc_blobs WHERE sha256 = ${sha256}`);
      if (existing === undefined) {
        db.run(
          sql`INSERT INTO doc_blobs (sha256, data, size_bytes, created_at)
              VALUES (${sha256}, ${data}, ${data.length}, ${new Date().toISOString()})`,
        );
      }
      return { sha256, sizeBytes: data.length };
    },
    get(sha256) {
      const row = db.get<{ data: Buffer; size_bytes: number }>(
        sql`SELECT data, size_bytes FROM doc_blobs WHERE sha256 = ${sha256}`,
      );
      if (row === undefined) return undefined;
      return { data: Buffer.from(row.data), sizeBytes: row.size_bytes };
    },
    has(sha256) {
      return db.get<{ sha256: string }>(sql`SELECT sha256 FROM doc_blobs WHERE sha256 = ${sha256}`) !== undefined;
    },
  };
}

/** The seam other plugins inject to store artifacts (iep finalize-on-execution). */
export const fileStoreServiceRef = createServiceRef<FileStore>({ id: "plugin.files.store" });

export const fileStoreServiceFactory = createServiceFactory({
  service: fileStoreServiceRef,
  deps: { database: coreServices.database },
  async factory({ database }) {
    const db = await (database as DatabaseService).getClient();
    ensureBlobTables(db);
    return createFileStore(db);
  },
});
