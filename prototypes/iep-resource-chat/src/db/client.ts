import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const connectionString = process.env.DATABASE_URL;
const globalForPostgres = globalThis as typeof globalThis & {
  __iepResourceChatPostgres?: ReturnType<typeof postgres>;
};

export function getDb() {
  if (!connectionString) {
    throw new Error("DATABASE_URL is required to initialize the database.");
  }

  globalForPostgres.__iepResourceChatPostgres ??= postgres(connectionString, {
    max: 5,
  });

  return drizzle(globalForPostgres.__iepResourceChatPostgres, { schema });
}
