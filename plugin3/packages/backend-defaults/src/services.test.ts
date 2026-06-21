import { describe, it, expect } from "vitest";
import { sql } from "drizzle-orm";
import { Hono } from "hono";
import { coreServices } from "@keystone/backend-plugin-api";
import { ServiceRegistry } from "@keystone/backend-app-api";
import { readConfig } from "@keystone/config";
import { defaultServiceFactories } from "./services.js";
import { createRealtimeBus } from "./realtimeBus.js";

describe("default service factories", () => {
  function registry() {
    return new ServiceRegistry(
      defaultServiceFactories({
        config: readConfig({ backend: { database: { path: ":memory:" } } }),
        app: new Hono(),
        events: createRealtimeBus(),
      }),
    );
  }

  it("provides a plugin-scoped logger child without throwing", async () => {
    const logger = await registry().get(coreServices.logger, "hello");
    expect(() => logger.info("hi", { a: 1 })).not.toThrow();
    expect(typeof logger.child).toBe("function");
  });

  it("shares one Drizzle client across plugins (root context built once) and runs SQL", async () => {
    const reg = registry();
    const dbA = await reg.get(coreServices.database, "a");
    const dbB = await reg.get(coreServices.database, "b");
    const clientA = await dbA.getClient();
    const clientB = await dbB.getClient();
    expect(clientA).toBe(clientB);

    clientA.run(sql`create table t (id integer primary key, label text)`);
    clientA.run(sql`insert into t (label) values ('alpha')`);
    const rows = clientA.all<{ id: number; label: string }>(sql`select * from t`);
    expect(rows).toEqual([{ id: 1, label: "alpha" }]);
  });

  it("the access-control service forwards edges (edge policy) and fails closed without them", async () => {
    const ac = await registry().get(coreServices.accessControl, "hello");
    const { policy, all, kindIn, edge, principalId, target } = await import("@keystone/rights");
    const guardian = policy(
      "matter.read",
      all(kindIn("family"), edge("directory.GUARDIAN_OF", principalId, target("matterId"))),
    );
    const pat = { id: "pat", kind: "family" };
    const edges = [{ predicate: "directory.GUARDIAN_OF", subject: "pat", object: "m-9" }];

    // edges provided + matching → allow
    expect(ac.canPerform(guardian, { matterId: "m-9" }, pat, edges).allowed).toBe(true);
    // edges provided + none matching (loaded-but-empty) → decided deny
    expect(ac.canPerform(guardian, { matterId: "m-9" }, pat, []).allowed).toBe(false);
    // edges OMITTED on an edge-gated policy → fail-closed (undecidable), not a grant
    const noEdges = ac.canPerform(guardian, { matterId: "m-9" }, pat);
    expect(noEdges.allowed).toBe(false);
    expect(noEdges.reason).toMatch(/undecidable/);
  });

  it("the real auditor appends to audit_log and reads it back (not a stub)", async () => {
    const auditor = await registry().get(coreServices.auditor, "hello");
    auditor.emit({ channel: "hello", action: "greeted", principalId: "casey", payload: { note: "hi" } });
    auditor.emit({ channel: "hello", action: "reset", principalId: "casey" });
    const recent = auditor.recent("hello");
    expect(recent).toHaveLength(2);
    expect(recent[0]).toMatchObject({ channel: "hello", action: "reset", principalId: "casey" });
    expect(recent[1]).toMatchObject({ action: "greeted", payload: { note: "hi" } });
    expect(recent.every((r) => typeof r.at === "string")).toBe(true);
  });
});

describe("dev auth identity (security-critical)", () => {
  const PERSONA = '{"id":"mallory","kind":"administrator"}';
  async function authWith(env: Record<string, string | undefined>) {
    const saved = { NODE_ENV: process.env["NODE_ENV"], KS_DEV_AUTH: process.env["KS_DEV_AUTH"] };
    Object.assign(process.env, env);
    try {
      // await INSIDE the try so the factory (which reads process.env at
      // construction) runs while the override is in place.
      return await new ServiceRegistry(
        defaultServiceFactories({ config: readConfig({}), app: new Hono(), events: createRealtimeBus() }),
      ).get(coreServices.auth, "any");
    } finally {
      process.env["NODE_ENV"] = saved.NODE_ENV;
      process.env["KS_DEV_AUTH"] = saved.KS_DEV_AUTH;
    }
  }

  it("trusts the persona header in development", async () => {
    const auth = await authWith({ NODE_ENV: "development", KS_DEV_AUTH: undefined });
    expect(auth.principalFromHeaders(new Headers({ "x-keystone-persona": PERSONA }))).toEqual({
      id: "mallory",
      kind: "administrator",
    });
  });

  it("FAILS CLOSED in production: ignores the spoofable header (returns no principal)", async () => {
    const auth = await authWith({ NODE_ENV: "production", KS_DEV_AUTH: undefined });
    expect(auth.principalFromHeaders(new Headers({ "x-keystone-persona": PERSONA }))).toBeUndefined();
  });

  it("opts back in only with KS_DEV_AUTH=true (explicit, unsafe)", async () => {
    const auth = await authWith({ NODE_ENV: "production", KS_DEV_AUTH: "true" });
    expect(auth.principalFromHeaders(new Headers({ "x-keystone-persona": PERSONA }))).toEqual({
      id: "mallory",
      kind: "administrator",
    });
  });

  it("returns undefined for a malformed header", async () => {
    const auth = await authWith({ NODE_ENV: "development", KS_DEV_AUTH: undefined });
    expect(auth.principalFromHeaders(new Headers({ "x-keystone-persona": "not json" }))).toBeUndefined();
    expect(auth.principalFromHeaders(new Headers())).toBeUndefined();
  });
});
