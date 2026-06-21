import { afterEach, describe, expect, it } from "vitest";
import { gatesApiRef } from "@plugin/plugin-example";
import { getHost, inMemorySource, resetHostCache } from "./boot.js";

/** Standard in-memory fixture set the tests pass to getHost. */
function fixtures() {
  return inMemorySource([
    [
      "federal",
      {
        gates: [
          { id: "OBL-007", severity: "block" },
          { id: "OBL-008", severity: "block" },
        ],
        directory: [
          { id: "fam1", kind: "family", displayName: "Pat Rivera (family)" },
          { id: "cm1", kind: "case_manager", displayName: "Casey Liu (case manager)" },
          { id: "set1", kind: "special_ed_teacher", displayName: "Sam Davies (sped teacher)" },
          { id: "get1", kind: "gen_ed_teacher", displayName: "Tia Brooks (gen-ed teacher)" },
          { id: "adm1", kind: "administrator", displayName: "Avery Singh (administrator)" },
        ],
      },
    ],
    [
      "district",
      {
        gates: [
          { id: "OBL-007", severity: "warn", citation: "34 CFR §300.503" },
        ],
      },
    ],
  ]);
}

afterEach(() => {
  resetHostCache();
});

describe("host boot", () => {
  it("creates a host with all 15 configured plugins activated", async () => {
    const { instance } = await getHost(fixtures());
    expect([...instance.activationOrder].sort()).toEqual([
      "admin-provisioning",
      "audiences",
      "audiences-module-rights-graph",
      "calendar",
      "consumer",
      "directory",
      "example",
      "feed",
      "host",
      "meetings",
      "meetings-config",
      "personas",
      "routing",
      "templates",
      "templates-module-markdown",
    ]);
  });

  it("composed merged config reflects floor enforcement (federal's block stays block)", async () => {
    const { instance } = await getHost(fixtures());
    const merged = (await instance.resolver.layers()).value as {
      gates: { id: string; severity: string; citation?: string }[];
    };
    const obl7 = merged.gates.find((g) => g.id === "OBL-007");
    expect(obl7?.severity).toBe("block");
    expect(obl7?.citation).toBe("34 CFR §300.503");
  });

  it("GatesApi is wired through ApiRegistry and reflects floor enforcement", async () => {
    const { instance } = await getHost(fixtures());
    const api = instance.apiRegistry.get(gatesApiRef);
    expect(api.eval("OBL-007")).toBe("block");
    expect(api.eval("OBL-008")).toBe("block");
  });

  it("getHost is idempotent (returns the same instance across calls)", async () => {
    const first = await getHost(fixtures());
    const second = await getHost();
    expect(second.instance).toBe(first.instance);
    expect(second.mutator).toBe(first.mutator);
  });

  it("resetHostCache forces a fresh host construction", async () => {
    const first = await getHost(fixtures());
    resetHostCache();
    const second = await getHost(fixtures());
    expect(second.instance).not.toBe(first.instance);
  });

  it("mutator can apply ops + the source is updated", async () => {
    const { mutator, source } = await getHost(fixtures());
    await mutator.apply(
      [
        {
          op: "list.update",
          layer: "district",
          path: ["gates"],
          identity: "OBL-007",
          patch: { severity: "block" },
        },
      ],
      "test-user",
    );
    const district = (await source.read({ id: "district" })) as {
      gates: { severity: string }[];
    };
    expect(district.gates[0]?.severity).toBe("block");
  });

  it("exposes a DevPersonaSwitcher AuthService with the seeded directory", async () => {
    const { auth } = await getHost(fixtures());
    const list = await auth.listAvailablePersonas();
    const ids = list.map((p) => p.id).sort();
    expect(ids).toEqual(["adm1", "cm1", "fam1", "get1", "set1"]);
  });

  it("auth.getCurrentPersona resolves the seeded persona for a known cookie", async () => {
    const { auth } = await getHost(fixtures());
    const req = {
      cookies: {
        get(name: string) {
          return name === auth.cookieName ? { value: "cm1" } : undefined;
        },
      },
    };
    const p = await auth.getCurrentPersona(req);
    expect(p?.id).toBe("cm1");
    expect(p?.kind).toBe("case_manager");
  });

  it("auth.getCurrentPersona returns null when no cookie present", async () => {
    const { auth } = await getHost(fixtures());
    const p = await auth.getCurrentPersona({
      cookies: { get: () => undefined },
    });
    expect(p).toBeNull();
  });
});
