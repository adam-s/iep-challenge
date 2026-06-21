import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const globalForPostgres = globalThis as typeof globalThis & {
  __iepMessagingPostgres?: ReturnType<typeof postgres>;
};

export function getDb() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is required to initialize the database.");
  }

  globalForPostgres.__iepMessagingPostgres ??= postgres(connectionString, {
    max: 5,
    onnotice: () => {},
  });

  return drizzle(globalForPostgres.__iepMessagingPostgres, { schema });
}

export type Db = ReturnType<typeof getDb>;
