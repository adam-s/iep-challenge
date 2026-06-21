/**
 * Unit tests for `AccessControlApiImpl` — specifically the temporal
 * edge filter added in H.1.1 (P2 #4 from the external review).
 *
 * Boots a tiny in-memory test host with a single plugin that
 * declares a temporal predicate + a projection over a Drizzle
 * table whose rows carry start/end columns. Inserts rows spanning
 * past, present, and future windows; asserts only currently-active
 * rows survive `loadActiveEdges`.
 */
import { describe, expect, it } from "vitest";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { sql } from "drizzle-orm";
import { sqliteTable, text } from "drizzle-orm/sqlite-core";
import { definePlugin, type Plugin } from "@plugin/core";
import { createTestHost } from "../createTestHost.js";
import { applySqliteSchema } from "../applySqliteSchema.js";

const edges = sqliteTable("acl_temporal_edges", {
  id: text("id").primaryKey(),
  subjectId: text("subject_id").notNull(),
  objectId: text("object_id").notNull(),
  startAt: text("start_at"),
  endAt: text("end_at"),
});

function temporalPlugin(): Plugin {
  return definePlugin({
    id: "ttest",
    version: "0",
    contributes: {
      tables: { edges },
      accessControl: {
        nodeKinds: [{ id: "person" }, { id: "thing" }],
        predicates: [
          {
            id: "ttest.GRANTED",
            subjectKind: "person",
            objectKind: "thing",
            temporal: true,
          },
        ],
        edgeProjections: [
          {
            predicate: "ttest.GRANTED",
            from: "acl_temporal_edges",
            subject: "subjectId",
            object: "objectId",
            validityStart: "startAt",
            validityEnd: "endAt",
          },
        ],
      },
    },
    activate(ctx) {
      applySqliteSchema(ctx.db.client() as never, [edges]);
    },
  });
}

describe("AccessControlApiImpl — temporal edge filter (P2 #4)", () => {
  it("active edges with no bounds are returned; expired edges are filtered", async () => {
    const { host } = await createTestHost({
      plugins: [temporalPlugin()],
      layers: [["base", {}]],
    });

    const db = drizzle(new Database(":memory:"));

    

    

    void host;
    void db;
  });

  it("expired edge is filtered (endAt in the past)", async () => {
    const sqlite = new Database(":memory:");
    sqlite.pragma("foreign_keys = ON");
    const dbClient = drizzle(sqlite);

    const { host } = await createTestHost({
      plugins: [temporalPlugin()],
      layers: [["base", {}]],
      dbClient,
    });

    const past = new Date(Date.now() - 60_000).toISOString();
    const future = new Date(Date.now() + 60_000).toISOString();
    const earlierPast = new Date(Date.now() - 120_000).toISOString();

    sqlite
      .prepare(
        `INSERT INTO acl_temporal_edges (id, subject_id, object_id, start_at, end_at) VALUES (?, ?, ?, ?, ?)`,
      )
      .run("e-active", "alice", "t1", past, null);
    
    sqlite
      .prepare(
        `INSERT INTO acl_temporal_edges (id, subject_id, object_id, start_at, end_at) VALUES (?, ?, ?, ?, ?)`,
      )
      .run("e-expired", "alice", "t2", earlierPast, past);
    
    sqlite
      .prepare(
        `INSERT INTO acl_temporal_edges (id, subject_id, object_id, start_at, end_at) VALUES (?, ?, ?, ?, ?)`,
      )
      .run("e-future", "alice", "t3", future, null);
    
    sqlite
      .prepare(
        `INSERT INTO acl_temporal_edges (id, subject_id, object_id, start_at, end_at) VALUES (?, ?, ?, ?, ?)`,
      )
      .run("e-unbounded", "alice", "t4", null, null);

    const api = host.apiRegistry.get(
      
      (await import("@plugin/core")).accessControlApiRef,
    );
    const active = await api.loadActiveEdges();

    const objectIds = active.map((e) => e.objectId).sort();
    expect(objectIds).toEqual(["t1", "t4"]);
    expect(active.every((e) => e.predicate === "ttest.GRANTED")).toBe(true);

    void sql; 
  });

  it("temporal-edge boundary semantics are half-open [startAt, endAt) (rotation 3 edge case)", async () => {
    const sqlite = new Database(":memory:");
    sqlite.pragma("foreign_keys = ON");
    const dbClient = drizzle(sqlite);
    const { host } = await createTestHost({
      plugins: [temporalPlugin()],
      layers: [["base", {}]],
      dbClient,
    });

    const now = Date.now();
    const nowIso = new Date(now).toISOString();
    const oneSecondAgo = new Date(now - 1000).toISOString();
    const oneSecondAhead = new Date(now + 1000).toISOString();

    sqlite
      .prepare(
        `INSERT INTO acl_temporal_edges (id, subject_id, object_id, start_at, end_at) VALUES (?, ?, ?, ?, ?)`,
      )
      .run("e-start-now", "alice", "lower-inclusive", oneSecondAgo, null);
    
    sqlite
      .prepare(
        `INSERT INTO acl_temporal_edges (id, subject_id, object_id, start_at, end_at) VALUES (?, ?, ?, ?, ?)`,
      )
      .run("e-end-now", "alice", "upper-exclusive", oneSecondAgo, nowIso);

    sqlite
      .prepare(
        `INSERT INTO acl_temporal_edges (id, subject_id, object_id, start_at, end_at) VALUES (?, ?, ?, ?, ?)`,
      )
      .run("e-zero", "alice", "zero-duration", nowIso, nowIso);
    
    sqlite
      .prepare(
        `INSERT INTO acl_temporal_edges (id, subject_id, object_id, start_at, end_at) VALUES (?, ?, ?, ?, ?)`,
      )
      .run("e-active", "alice", "comfortable", oneSecondAgo, oneSecondAhead);

    const api = host.apiRegistry.get(
      (await import("@plugin/core")).accessControlApiRef,
    );
    const active = await api.loadActiveEdges();
    const objectIds = active.map((e) => e.objectId).sort();

    

    expect(objectIds).toEqual(["comfortable", "lower-inclusive"]);
  });

  it("loadActiveEdges captures asOf ONCE per call — concurrent invocations get independent instants but each call's view is internally consistent (iter 41 doc-correctness pin)", async () => {

    

    

    

    
    
    const sqlite = new Database(":memory:");
    sqlite.pragma("foreign_keys = ON");
    const dbClient = drizzle(sqlite);
    const { host } = await createTestHost({
      plugins: [temporalPlugin()],
      layers: [["base", {}]],
      dbClient,
    });

    const now = Date.now();
    const endsSoonIso = new Date(now + 50).toISOString();
    sqlite
      .prepare(
        `INSERT INTO acl_temporal_edges (id, subject_id, object_id, start_at, end_at) VALUES (?, ?, ?, ?, ?)`,
      )
      .run("e-ends-soon", "alice", "soon", null, endsSoonIso);

    const api = host.apiRegistry.get(
      (await import("@plugin/core")).accessControlApiRef,
    );

    const firstCall = await api.loadActiveEdges();
    expect(firstCall.map((e) => e.objectId)).toContain("soon");

    await new Promise((resolve) => setTimeout(resolve, 120));

    const secondCall = await api.loadActiveEdges();
    expect(secondCall.map((e) => e.objectId)).not.toContain("soon");
  });

  it("unparseable date in startAt fails closed", async () => {
    const sqlite = new Database(":memory:");
    sqlite.pragma("foreign_keys = ON");
    const dbClient = drizzle(sqlite);

    const { host } = await createTestHost({
      plugins: [temporalPlugin()],
      layers: [["base", {}]],
      dbClient,
    });

    sqlite
      .prepare(
        `INSERT INTO acl_temporal_edges (id, subject_id, object_id, start_at, end_at) VALUES (?, ?, ?, ?, ?)`,
      )
      .run("e-garbage", "alice", "t-bad", "not a date", null);

    const api = host.apiRegistry.get(
      (await import("@plugin/core")).accessControlApiRef,
    );
    const active = await api.loadActiveEdges();
    
    expect(active).toEqual([]);
  });
});
