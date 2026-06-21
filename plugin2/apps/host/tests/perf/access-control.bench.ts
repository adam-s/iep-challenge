/**
 * Access-control perf — Vitest bench sweep across edge counts.
 *
 *   pnpm vitest bench apps/host/tests/perf
 *
 * Each describe block runs the same operation at increasing edge
 * counts. Vitest's bench runner reports ops/sec and percentiles;
 * the relative-rank column makes Big-O regressions obvious — a
 * jump from 10x to 100x between size tiers is the canonical
 * "you accidentally introduced quadratic behavior" signature.
 *
 * Sizes (10 / 100 / 1000 / 10000):
 *   10      ≈ today's seed (6 real edges + small pad)
 *   100     ≈ small district matter caseload
 *   1000    ≈ medium district
 *   10000   ≈ multi-tenant scale
 */
import { bench, describe } from "vitest";
import { bootHostWithEdges, getAc, PRINCIPAL, type PerfHost } from "./setup.js";

const EDGE_SIZES = [10, 100, 1000, 10000] as const;

const hosts: Map<number, PerfHost> = new Map();
async function getHost(n: number): Promise<PerfHost> {
  let h = hosts.get(n);
  if (h === undefined) {
    h = await bootHostWithEdges(n);
    hosts.set(n, h);
  }
  return h;
}

describe("canPerform — role-only policy (directory.addPerson)", () => {
  for (const n of EDGE_SIZES) {
    bench(`${String(n)} edges`, async () => {
      const ac = getAc((await getHost(n)).host);
      await ac.canPerform("directory.addPerson", {}, PRINCIPAL.ADMIN);
    });
  }
});

describe("canPerform — edge-form policy (directory.attachToMatter)", () => {
  for (const n of EDGE_SIZES) {
    bench(`${String(n)} edges`, async () => {
      const ac = getAc((await getHost(n)).host);
      await ac.canPerform(
        "directory.attachToMatter",
        {
          partyId: "anyone",
          matterId: "demo-001",
          edgeKind: "case_manager",
        },
        PRINCIPAL.CASEY,
      );
    });
  }
});

describe("canRead — document.read", () => {
  for (const n of EDGE_SIZES) {
    bench(`${String(n)} edges`, async () => {
      const ac = getAc((await getHost(n)).host);
      await ac.canRead(
        "document.read",
        { matterId: "demo-001", authorPartyId: "someone" },
        PRINCIPAL.CASEY,
      );
    });
  }
});

describe("filterReadable — 100 documents × document.read", () => {
  const items = Array.from({ length: 100 }, (_, i) => ({
    id: `doc-${String(i)}`,
    matterId: "demo-001",
    authorPartyId: "someone",
  }));
  const resolveTarget = (d: (typeof items)[number]) => ({
    matterId: d.matterId,
    authorPartyId: d.authorPartyId,
  });
  for (const n of EDGE_SIZES) {
    bench(`${String(n)} edges`, async () => {
      const ac = getAc((await getHost(n)).host);
      await ac.filterReadable("document.read", items, PRINCIPAL.CASEY, resolveTarget);
    });
  }
});

import { directoryApiRef } from "@plugin/plugin-directory";

describe("directoryApi.listPartyIdsForMatter — should be flat", () => {
  for (const n of EDGE_SIZES) {
    bench(`${String(n)} edges`, async () => {
      const { host } = await getHost(n);
      const dir = host.apiRegistry.get(directoryApiRef);
      dir.listPartyIdsForMatter("demo-001");
    });
  }
});
