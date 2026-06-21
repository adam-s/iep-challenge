-- Postgres 15+ NULLS NOT DISTINCT semantics: rows whose unique-key columns
-- include NULL still collide. drizzle-orm 0.45 can't emit the clause yet,
-- so the index is created here manually. Schema/graph.ts and schema/role.ts
-- carry the uniqueIndex declarations so drizzle's snapshot tracks them.
CREATE UNIQUE INDEX "role_assignments_canonical_idx" ON "role_assignments" USING btree ("person_id","role","scope_kind","scope_id","start_at") NULLS NOT DISTINCT;--> statement-breakpoint
CREATE UNIQUE INDEX "graph_edges_canonical_idx" ON "graph_edges" USING btree ("predicate","subject_kind","subject_id","object_kind","object_id","scope_kind","scope_id","start_at") NULLS NOT DISTINCT;--> statement-breakpoint
ALTER TABLE "role_assignments" ADD CONSTRAINT "role_assignments_temporal_validity" CHECK ("role_assignments"."start_at" IS NULL OR "role_assignments"."end_at" IS NULL OR "role_assignments"."start_at" <= "role_assignments"."end_at");--> statement-breakpoint
ALTER TABLE "role_assignments" ADD CONSTRAINT "role_assignments_scope_id_required" CHECK ("role_assignments"."scope_kind" = 'district' OR "role_assignments"."scope_id" IS NOT NULL);--> statement-breakpoint
ALTER TABLE "graph_edges" ADD CONSTRAINT "graph_edges_temporal_validity" CHECK ("graph_edges"."start_at" IS NULL OR "graph_edges"."end_at" IS NULL OR "graph_edges"."start_at" <= "graph_edges"."end_at");
