/**
 * Query-count invariants for the cross-caseload BATCH read paths
 * (matter list + deadlines surfaces).
 *
 * These guard the N+1 fixes: listDocumentsForMatters /
 * listWorkflowsForMatters must issue ONE query regardless of how many
 * matters are requested (previously one query per matter), and
 * directory.getByIds must hit the added-persons store AT MOST ONCE
 * regardless of how many ids are passed (previously one query per
 * runtime-added id, zero for seed parties).
 */
import { describe, expect, it } from "vitest";
import { documentApiRef } from "@plugin/document";
import { workflowApiRef } from "@plugin/workflow";
import { directoryApiRef } from "@plugin/plugin-directory";
import { bootHostWithEdges } from "./setup.js";

const matterIds = (n: number): string[] =>
  Array.from({ length: n }, (_, i) => `matter-${String(i)}`);

describe("batch read query-count invariants", () => {
  it("listDocumentsForMatters issues one query regardless of matter count", async () => {
    const host = await bootHostWithEdges(0);
    const docs = host.host.apiRegistry.get(documentApiRef);

    host.tracked.reset();
    docs.listDocumentsForMatters(matterIds(10));
    const c10 = host.tracked.summary().totalCalls;

    host.tracked.reset();
    docs.listDocumentsForMatters(matterIds(1000));
    const c1000 = host.tracked.summary().totalCalls;

    expect(c1000).toBe(c10);
    expect(c10).toBe(1);
  });

  it("listDocumentsForMatters([]) issues zero queries and returns an empty map", async () => {
    const host = await bootHostWithEdges(0);
    const docs = host.host.apiRegistry.get(documentApiRef);
    host.tracked.reset();
    const out = docs.listDocumentsForMatters([]);
    expect(host.tracked.summary().totalCalls).toBe(0);
    expect(out.size).toBe(0);
  });

  it("listWorkflowsForMatters issues one query regardless of matter count", async () => {
    const host = await bootHostWithEdges(0);
    const workflows = host.host.apiRegistry.get(workflowApiRef);

    host.tracked.reset();
    workflows.listWorkflowsForMatters(matterIds(10));
    const c10 = host.tracked.summary().totalCalls;

    host.tracked.reset();
    workflows.listWorkflowsForMatters(matterIds(1000));
    const c1000 = host.tracked.summary().totalCalls;

    expect(c1000).toBe(c10);
    expect(c10).toBe(1);
  });

  it("groups documents into the correct matter bucket (grouping correctness, not just count)", async () => {
    const host = await bootHostWithEdges(0);
    const docs = host.host.apiRegistry.get(documentApiRef);
    const mk = (id: string, matterId: string): void => {
      docs.createDocument({
        id,
        matterId,
        type: "iep",
        title: id,
        state: "draft",
        source: "district",
        authorPartyId: "casey-liu",
      });
    };
    mk("d1", "m-a");
    mk("d2", "m-a");
    mk("d3", "m-b");

    const out = docs.listDocumentsForMatters(["m-a", "m-b", "m-empty"]);
    expect(
      (out.get("m-a") ?? []).map((d) => d.id).sort(),
    ).toEqual(["d1", "d2"]);
    expect((out.get("m-b") ?? []).map((d) => d.id)).toEqual(["d3"]);
    expect(out.get("m-empty")).toEqual([]);
    // A doc in neither requested matter must not leak into any bucket.
    mk("d4", "m-other");
    const out2 = docs.listDocumentsForMatters(["m-a"]);
    expect((out2.get("m-a") ?? []).map((d) => d.id).sort()).toEqual([
      "d1",
      "d2",
    ]);
    expect(out2.has("m-other")).toBe(false);
  });

  it("every requested matter gets a (possibly empty) bucket", async () => {
    const host = await bootHostWithEdges(0);
    const docs = host.host.apiRegistry.get(documentApiRef);
    const out = docs.listDocumentsForMatters(["a", "b", "c"]);
    expect([...out.keys()].sort()).toEqual(["a", "b", "c"]);
    for (const v of out.values()) expect(Array.isArray(v)).toBe(true);
  });

  it("directory.getByIds hits the store at most once regardless of non-seed id count", async () => {
    const host = await bootHostWithEdges(0);
    const dir = host.host.apiRegistry.get(directoryApiRef);
    const withGhosts = (n: number): string[] => [
      "casey-liu",
      ...Array.from({ length: n }, (_, i) => `ghost-${String(i)}`),
    ];

    host.tracked.reset();
    dir.getByIds(withGhosts(10));
    const g10 = host.tracked.summary().totalCalls;

    host.tracked.reset();
    dir.getByIds(withGhosts(1000));
    const g1000 = host.tracked.summary().totalCalls;

    // Constant — one listAddedPersons query (some ids are non-seed),
    // NOT one query per ghost id.
    expect(g1000).toBe(g10);
    expect(g10).toBe(1);
  });

  it("directory.getByIds over only seed parties issues zero queries", async () => {
    const host = await bootHostWithEdges(0);
    const dir = host.host.apiRegistry.get(directoryApiRef);
    host.tracked.reset();
    const out = dir.getByIds(["casey-liu", "pat-rivera"]);
    expect(host.tracked.summary().totalCalls).toBe(0);
    // Both are seed demo parties, so both resolve.
    expect(out.length).toBe(2);
  });
});
