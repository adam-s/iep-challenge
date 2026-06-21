import { describe, expect, it } from "vitest";
import { planFanout, sliceByRecipient, type RecipientSlice } from "./role-slice";

const A = "00000000-0000-0000-0000-00000000000a";
const B = "00000000-0000-0000-0000-00000000000b";

function support(o: {
  id: string;
  ownerId?: string | null;
  ownerKind?: "person" | "role" | null;
  description?: string;
  frequency?: string | null;
}) {
  return {
    id: o.id,
    description: o.description ?? `support ${o.id}`,
    frequency: o.frequency ?? "daily",
    settingScope: "gen_ed",
    responsiblePartyKind: o.ownerKind === undefined ? "person" : o.ownerKind,
    responsiblePartyId: o.ownerId === undefined ? A : o.ownerId,
  };
}

function service(o: {
  id: string;
  providerId?: string | null;
  providerKind?: "person" | "role" | null;
  serviceType?: string;
}) {
  return {
    id: o.id,
    serviceType: o.serviceType ?? "speech_language",
    minutes: 30,
    frequency: "2x/week",
    location: "pull_out",
    providerKind: o.providerKind === undefined ? "person" : o.providerKind,
    providerId: o.providerId === undefined ? B : o.providerId,
  };
}

describe("sliceByRecipient", () => {
  it("buckets supports + services under the same person", () => {
    const out = sliceByRecipient(
      [support({ id: "s1", ownerId: A })],
      [service({ id: "p1", providerId: A })],
    );
    expect(out).toHaveLength(1);
    expect(out[0].recipientPersonId).toBe(A);
    expect(out[0].slice.supports).toHaveLength(1);
    expect(out[0].slice.services).toHaveLength(1);
  });

  it("produces one bucket per distinct recipient", () => {
    const out = sliceByRecipient(
      [support({ id: "s1", ownerId: A }), support({ id: "s2", ownerId: B })],
      [service({ id: "p1", providerId: B })],
    );
    expect(out.map((r) => r.recipientPersonId).sort()).toEqual([A, B]);
    const a = out.find((r) => r.recipientPersonId === A)!;
    const b = out.find((r) => r.recipientPersonId === B)!;
    expect(a.slice.services).toHaveLength(0);
    expect(b.slice.services).toHaveLength(1);
    expect(b.slice.supports).toHaveLength(1);
  });

  it("skips supports/services without a concrete person owner", () => {
    const out = sliceByRecipient(
      [
        support({ id: "s1", ownerId: null, ownerKind: null }),
        support({ id: "s2", ownerKind: "role", ownerId: A }),
      ],
      [service({ id: "p1", providerKind: null, providerId: null })],
    );
    expect(out).toHaveLength(0);
  });

  it("is deterministic across input order", () => {
    const x = sliceByRecipient(
      [support({ id: "s1", ownerId: A }), support({ id: "s2", ownerId: B })],
      [],
    );
    const y = sliceByRecipient(
      [support({ id: "s2", ownerId: B }), support({ id: "s1", ownerId: A })],
      [],
    );
    expect(x).toEqual(y);
  });
});

function slice(personId: string): RecipientSlice {
  return {
    recipientPersonId: personId,
    slice: {
      supports: [
        {
          obligationId: `o-${personId}`,
          label: "support",
          frequency: "daily",
          settingScope: "gen_ed",
        },
      ],
      services: [],
    },
  };
}

describe("planFanout", () => {
  it("inserts everything when no existing notices", () => {
    const plan = planFanout([slice(A), slice(B)], new Set());
    expect(plan.toInsert).toHaveLength(2);
    expect(plan.toUpdate).toHaveLength(0);
    expect(plan.fannedOutCount).toBe(2);
  });

  it("updates existing recipients and inserts new ones", () => {
    const plan = planFanout([slice(A), slice(B)], new Set([A]));
    expect(plan.toUpdate.map((r) => r.recipientPersonId)).toEqual([A]);
    expect(plan.toInsert.map((r) => r.recipientPersonId)).toEqual([B]);
    expect(plan.fannedOutCount).toBe(1);
  });

  it("is idempotent when every recipient already has a notice", () => {
    const plan = planFanout([slice(A), slice(B)], new Set([A, B]));
    expect(plan.toInsert).toHaveLength(0);
    expect(plan.toUpdate).toHaveLength(2);
    expect(plan.fannedOutCount).toBe(0);
  });

  it("does not count existing-but-absent recipients (no orphan deletes)", () => {
    // A previously had a notice (e.g., from a prior amendment) but is no
    // longer a responsible party. The plan should ignore them entirely —
    // it neither updates nor counts a stale recipient as fanned-out.
    const plan = planFanout([slice(B)], new Set([A, B]));
    expect(plan.toInsert).toHaveLength(0);
    expect(plan.toUpdate.map((r) => r.recipientPersonId)).toEqual([B]);
    expect(plan.fannedOutCount).toBe(0);
  });
});
