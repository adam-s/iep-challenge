/**
 * SQL query-count invariants for the access-control hot paths.
 *
 * Catches the bug class where a refactor accidentally turns a
 * bounded operation into an N+1 fan-out — e.g., querying the
 * predicates table once per row instead of once per call. The
 * tracker wraps better-sqlite3 at the prepared-statement level so
 * EVERY .all() / .run() / .get() / .iterate() counts.
 *
 * Each test asserts the query count is INDEPENDENT of input size.
 * The numbers shipped here are baselines — if a future refactor
 * legitimately changes them, update them with intent (and a
 * comment explaining why), don't silently regenerate.
 */
import { describe, expect, it } from "vitest";
import { directoryApiRef } from "@plugin/plugin-directory";
import { type Document } from "@plugin/document";
import { formatQuerySummary } from "@plugin/runtime";
import { bootHostWithEdges, getAc, PRINCIPAL } from "./setup.js";

describe("SQL query-count invariants", () => {
  it("canPerform issues a constant query count regardless of edge size", async () => {
    const small = await bootHostWithEdges(10);
    const ac1 = getAc(small.host);
    await ac1.canPerform("directory.attachToMatter", {
      partyId: "x",
      matterId: "demo-001",
      edgeKind: "case_manager",
    }, PRINCIPAL.CASEY);
    const smallCount = small.tracked.summary().totalCalls;

    const large = await bootHostWithEdges(1000);
    const ac2 = getAc(large.host);
    await ac2.canPerform("directory.attachToMatter", {
      partyId: "x",
      matterId: "demo-001",
      edgeKind: "case_manager",
    }, PRINCIPAL.CASEY);
    const largeCount = large.tracked.summary().totalCalls;

    
    expect(largeCount).toBe(smallCount);

    
    
    expect(smallCount).toBeLessThanOrEqual(2);
  });

  it("filterReadable(N items) issues a constant query count regardless of N", async () => {
    const host = await bootHostWithEdges(100);
    const ac = getAc(host.host);
    const makeItems = (n: number): Document[] =>
      Array.from({ length: n }, (_, i) => ({
        id: `doc-${String(i)}`,
        matterId: "demo-001",
        type: "iep",
        title: "x",
        profile: {},
        state: "draft",
        source: "district",
        authorPartyId: "someone",
        previewLine: null,
        createdAt: "",
        updatedAt: "",
      })) as unknown as Document[];
    const resolve = (d: Document) => ({
      matterId: d.matterId,
      authorPartyId: d.authorPartyId,
    });

    host.tracked.reset();
    await ac.filterReadable("document.read", makeItems(10), PRINCIPAL.CASEY, resolve);
    const count10 = host.tracked.summary().totalCalls;

    host.tracked.reset();
    await ac.filterReadable("document.read", makeItems(1000), PRINCIPAL.CASEY, resolve);
    const count1000 = host.tracked.summary().totalCalls;

    

    expect(count1000).toBe(count10);
    expect(count10).toBeLessThanOrEqual(2);
  });

  it("filterReadableForPrincipals(P principals) issues a constant query count regardless of P", async () => {
    const host = await bootHostWithEdges(100);
    const ac = getAc(host.host);
    const items: Document[] = Array.from({ length: 20 }, (_, i) => ({
      id: `doc-${String(i)}`,
      matterId: "demo-001",
      type: "iep",
      title: "x",
      profile: {},
      state: "finalized",
      source: "district",
      authorPartyId: "someone",
      previewLine: null,
      createdAt: "",
      updatedAt: "",
    })) as unknown as Document[];
    const resolve = (d: Document) => ({
      matterId: d.matterId,
      authorPartyId: d.authorPartyId,
      state: (d as unknown as { state: string }).state,
    });
    const principals = (n: number) =>
      Array.from({ length: n }, (_, i) => ({
        personId: `person-${String(i)}`,
        kind: "case_manager" as const,
      }));

    host.tracked.reset();
    await ac.filterReadableForPrincipals("document.read", items, principals(2), resolve);
    const count2 = host.tracked.summary().totalCalls;

    host.tracked.reset();
    await ac.filterReadableForPrincipals("document.read", items, principals(50), resolve);
    const count50 = host.tracked.summary().totalCalls;

    // The edge table loads ONCE, shared across all principals — not one
    // edge-load per principal (the composer-visibility N+1 this fixes).
    expect(count50).toBe(count2);
    expect(count2).toBeLessThanOrEqual(1);
  });

  it("canPerform on a no-edge policy (iep.signAsRole) issues zero queries — so per-row sign decisions are not an N+1", async () => {
    // iep.signAsRole is a pure identity + role policy (no edge leaf), so
    // #loadEdgesForPolicy short-circuits to EMPTY_EDGES with no SELECT.
    // evaluateSignDecisions loops canPerform per unsigned signature row;
    // because each call costs zero queries, that loop is N in-memory
    // evaluations, not a directory_edges N+1. If a future edit added an
    // edge leaf to signAsRole, this would break and flag the per-row cost.
    const host = await bootHostWithEdges(1000);
    const ac = getAc(host.host);
    host.tracked.reset();
    await ac.canPerform(
      "iep.signAsRole",
      {
        documentId: "doc-x",
        matterId: "demo-001",
        role: "parent",
        partyId: "pat-rivera",
      },
      PRINCIPAL.PAT,
    );
    expect(
      host.tracked.summary().totalCalls,
      `expected 0 queries for a no-edge policy; got:\n${formatQuerySummary(host.tracked.summary())}`,
    ).toBe(0);
  });

  it("listPartyIdsForMatter issues exactly one SELECT", async () => {
    const host = await bootHostWithEdges(1000);
    const dir = host.host.apiRegistry.get(directoryApiRef);
    host.tracked.reset();
    dir.listPartyIdsForMatter("demo-001");
    const summary = host.tracked.summary();

    
    expect(
      summary.totalCalls,
      `expected 1 query; got:\n${formatQuerySummary(summary)}`,
    ).toBe(1);
  });

  it("canPerform on an unregistered action denies without touching the DB", async () => {
    // Deny-by-default short-circuits at the policy lookup (api.ts) BEFORE
    // #loadEdgesForPolicy runs — so an unknown action id costs zero queries
    // even with 1000 edges loaded. Pins that the no-policy path never grew
    // an edge-load (which would make every denied call hit directory_edges).
    const host = await bootHostWithEdges(1000);
    const ac = getAc(host.host);
    host.tracked.reset();
    const r = await ac.canPerform(
      "no.such.action",
      { matterId: "demo-001" },
      PRINCIPAL.CASEY,
    );
    expect(r.ok).toBe(false);
    expect(
      host.tracked.summary().totalCalls,
      `expected 0 queries on the deny-by-default path; got:\n${formatQuerySummary(host.tracked.summary())}`,
    ).toBe(0);
  });
});
