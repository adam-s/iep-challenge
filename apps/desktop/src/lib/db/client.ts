import { drizzle } from "drizzle-orm/better-sqlite3";
import Database from "better-sqlite3";
import path from "node:path";
import fs from "node:fs";
import * as schema from "./schema";

declare global {
  // Pin on globalThis so Next.js HMR doesn't leak DB handles across reloads.
  // eslint-disable-next-line no-var
  var __iepDesktopDb: ReturnType<typeof openDb> | undefined;
}

function openDb() {
  const dbPath =
    process.env.IEP_DB_PATH ?? path.resolve(process.cwd(), "data/app.db");
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const sqlite = new Database(dbPath);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  sqlite.exec(schema.INIT_SQL);
  return {
    sqlite,
    drizzle: drizzle(sqlite, { schema }),
  };
}

export const db = (globalThis.__iepDesktopDb ??= openDb()).drizzle;
export const sqlite = (globalThis.__iepDesktopDb ??= openDb()).sqlite;
