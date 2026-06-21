---
title: Tables and storage
description: Plugin-owned Drizzle tables and the SQLite-by-default store.
sidebar_position: 11
---

# Tables and storage

A plugin owns its tables. The default store is a single SQLite file
at `apps/host/.data/plugin_host.sqlite`. Schemas are declared with
[Drizzle ORM](https://orm.drizzle.team) and applied through the host's
plugin-scoped DB context.

## Declare a table

```ts
// plugins/messages/src/tables.ts
import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const messages = sqliteTable("messages_messages", {
  id: text("id").primaryKey(),
  conversationId: text("conversation_id").notNull(),
  authorId: text("author_id").notNull(),
  body: text("body").notNull(),
  createdAt: integer("created_at").notNull(),
});

export type Message = typeof messages.$inferSelect;
export type NewMessage = typeof messages.$inferInsert;
```

Add the table to the plugin manifest:

```ts
contributes: {
  tables: { messages },
}
```

Convention: the SQL table name is prefixed with the plugin id
(`messages_messages`) so a global lookup makes the owning plugin
obvious. The framework rejects two plugins registering the same SQL
name.

## Apply the schema

In the plugin's `activate(ctx)`:

```ts
import { applySqliteSchema } from "@plugin/runtime";

activate(ctx) {
  const db = ctx.db.client();
  applySqliteSchema(db, [messages]);
}
```

The plugin-scoped DB context only exposes write access to tables the
plugin owns. A plugin attempting to write to a sibling plugin's table
fails at runtime.

## Production migrations

For production migrations, run from the host:

```shell
cd apps/host
pnpm db:generate
```

The generated SQL lands at `apps/host/drizzle/migrations/`. Add the
new table to `apps/host/drizzle/schema.ts` so the migration generator
sees it.

## Why SQLite by default

A single file, no Docker, no port, no container. The cost-to-start of
a new plugin should be approximately zero; introducing a database
server would push every new plugin into "set up a Postgres
container" territory. Plugins that need a different store are still
allowed — they wire their own client and don't go through the host's
DB context.

## TOCTOU-safe mutations

A state-mutating query encodes its source-state precondition in the
SQL `WHERE` clause:

```ts
// OK — source-state check is part of the UPDATE
await db
  .update(messages)
  .set({ archived: 1 })
  .where(and(eq(messages.id, id), eq(messages.archived, 0)));
```

```ts
// BAD — TOCTOU race
const row = await db.select().from(messages).where(eq(messages.id, id));
if (row.archived !== 0) throw new Error("already archived");
await db.update(messages).set({ archived: 1 }).where(eq(messages.id, id));
```

The bad form passes a concurrent caller through. The good form
returns no row on the second concurrent caller, and the handler
treats "no rows changed" as the conflict.

## Next steps

- [Server actions](./server-actions.md)
- [Testing](./testing.md)
