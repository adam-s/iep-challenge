/**
 * IepMergeBox renders the signature roster and — when the signing window is open
 * and the current persona has an unsigned slot — a posture choice + a Sign button
 * that calls signAsRole. Data comes from a fake iep client; the thread-document-id
 * context supplies the IEP id (as a real host would via ThreadView).
 */
import { describe, it, expect, vi, afterEach } from "vitest";
import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { renderInApp } from "@keystone/frontend-test-utils";
import { eventsApiRef, type EventsApi } from "@keystone/frontend-plugin-api";
import { ThreadDocumentIdProvider } from "@keystone/plugin-messages";
import type { IepView } from "@keystone/plugin-iep-common";
import { IepMergeBox } from "./IepMergeBox.js";
import { iepApiRef, type IepClient } from "./api.js";

const noopEvents: EventsApi = { subscribe: () => () => undefined };

// Signing window open: the parent has signed; casey's case_manager slot is pending.
const VIEW: IepView = {
  id: "iep-1",
  matterId: "m-1",
  state: "draft",
  title: "Annual IEP — 2026",
  sections: {},
  allSigned: false,
  signingOpen: true,
  signatures: [
    { partyId: "pat", role: "parent", signedAt: "2026-05-22T10:00:00.000Z", posture: "agree", signedVersionN: 2, stale: false, revokedAt: null },
    { partyId: "casey", role: "case_manager", signedAt: null, posture: null, signedVersionN: null, stale: false, revokedAt: null },
  ],
  collaborators: [
    { personId: "casey", predicate: "directory.CASE_MANAGES" },
    { personId: "pat", predicate: "directory.GUARDIAN_OF" },
  ],
  readiness: {
    ready: false,
    gates: [
      { id: "consent", label: "Consent", satisfied: true, detail: "Granted" },
      { id: "meeting", label: "IEP meeting", satisfied: true, detail: "Adjourned — signing open" },
      { id: "signatures", label: "Signatures", satisfied: false, detail: "1 of 2 signed" },
    ],
  },
};

function fakeClient(signMock = vi.fn(async () => VIEW)): IepClient {
  return {
    getIep: { query: async () => VIEW },
    signAsRole: { mutate: signMock },
    revokeSignature: { mutate: vi.fn(async () => VIEW) },
  } as unknown as IepClient;
}

function render(client: IepClient) {
  return renderInApp(
    <ThreadDocumentIdProvider value="iep-1">
      <IepMergeBox />
    </ThreadDocumentIdProvider>,
    { apis: [[iepApiRef, client], [eventsApiRef, noopEvents]], principal: { id: "casey", kind: "case_manager" } },
  );
}

afterEach(() => cleanup());

describe("IepMergeBox", () => {
  it("shows the gate checklist, the roster, and a sign control for the viewer's pending slot", async () => {
    render(fakeClient());
    await waitFor(() => expect(screen.getByText("Sign-off")).toBeTruthy());
    // The pill counts SATISFIED GATES (the readiness report, rendered verbatim).
    expect(screen.getByText("2 of 3 requirements met")).toBeTruthy();
    // The checklist rows — what must happen for this IEP to take effect.
    expect(screen.getByText("Consent")).toBeTruthy();
    expect(screen.getByText("IEP meeting")).toBeTruthy();
    expect(screen.getByText("Signatures")).toBeTruthy();
    expect(screen.getByText(/1 of 2 signed/)).toBeTruthy(); // the signature gate's detail
    expect(screen.getByText("pat")).toBeTruthy(); // a roster row
    // casey (case_manager) has a pending slot → the Sign control is offered
    expect(screen.getByRole("button", { name: /Sign as case manager/ })).toBeTruthy();
  });

  it("a STALE roster: headline says re-signing is needed; the stale slot is signable; Withdrawn renders", async () => {
    const staleView: IepView = {
      ...VIEW,
      signingOpen: false, // the ARD is active — yet the stale slot must still surface
      signatures: [
        // casey signed v1; the IEP is at v2 → stale → the ONLY blocker (pat is
        // validly signed), so the stale headline branch fires.
        { partyId: "casey", role: "case_manager", signedAt: "2026-05-22T10:00:00.000Z", posture: "agree", signedVersionN: 1, stale: true, revokedAt: null },
        { partyId: "pat", role: "parent", signedAt: "2026-05-22T11:00:00.000Z", posture: "agree", signedVersionN: 2, stale: false, revokedAt: null },
      ],
    };
    render({ getIep: { query: async () => staleView }, signAsRole: { mutate: vi.fn() }, revokeSignature: { mutate: vi.fn() } } as unknown as IepClient);
    await waitFor(() => expect(screen.getByText("Sign-off")).toBeTruthy());
    expect(screen.getByText(/cover an earlier version — signing again is needed/)).toBeTruthy();
    expect(screen.getByText("Signed — earlier version")).toBeTruthy(); // casey's stale row
  });

  it("the viewer's validly-signed slot offers Withdraw; clicking calls revokeSignature", async () => {
    const signedView: IepView = {
      ...VIEW,
      signatures: [
        { partyId: "casey", role: "case_manager", signedAt: "2026-05-22T10:00:00.000Z", posture: "agree", signedVersionN: 2, stale: false, revokedAt: null },
        // pat withdrew earlier — the roster reads "Withdrawn" (plain language).
        { partyId: "pat", role: "parent", signedAt: null, posture: null, signedVersionN: null, stale: false, revokedAt: "2026-05-23T10:00:00.000Z" },
      ],
    };
    const revokeMock = vi.fn(async () => signedView);
    render({ getIep: { query: async () => signedView }, signAsRole: { mutate: vi.fn() }, revokeSignature: { mutate: revokeMock } } as unknown as IepClient);
    await waitFor(() => expect(screen.getByRole("button", { name: /Withdraw my signature/ })).toBeTruthy());
    expect(screen.getByText("Withdrawn")).toBeTruthy(); // pat's withdrawn row
    fireEvent.click(screen.getByRole("button", { name: /Withdraw my signature/ }));
    await waitFor(() => expect(revokeMock).toHaveBeenCalledWith({ iepId: "iep-1", role: "case_manager" }));
  });

  it("an EXECUTED record is sealed: window closed → no Withdraw affordance (the strand-proof gate)", async () => {
    const executedView: IepView = {
      ...VIEW,
      state: "active",
      allSigned: true,
      signingOpen: false, // the ARD activated — the window closed behind the outcome
      signatures: [
        { partyId: "casey", role: "case_manager", signedAt: "2026-05-22T10:00:00.000Z", posture: "agree", signedVersionN: 2, stale: false, revokedAt: null },
        { partyId: "pat", role: "parent", signedAt: "2026-05-23T10:00:00.000Z", posture: "agree", signedVersionN: 2, stale: false, revokedAt: null },
      ],
    };
    render({ getIep: { query: async () => executedView }, signAsRole: { mutate: vi.fn() }, revokeSignature: { mutate: vi.fn() } } as unknown as IepClient);
    await waitFor(() => expect(screen.getByText("This IEP is in effect.")).toBeTruthy());
    expect(screen.queryByRole("button", { name: /Withdraw my signature/ })).toBeNull();
  });

  it("a DECLINED IEP: the headline + pill read the family's decline, never 'in effect'", async () => {
    const declinedView: IepView = {
      ...VIEW,
      state: "rejected",
      signingOpen: false,
      allSigned: true, // the roster IS complete — the parent's response was disagree
      signatures: [
        { partyId: "pat", role: "parent", signedAt: "2026-05-22T10:00:00.000Z", posture: "disagree", signedVersionN: 2, stale: false, revokedAt: null },
        { partyId: "casey", role: "case_manager", signedAt: "2026-05-22T11:00:00.000Z", posture: "agree", signedVersionN: 2, stale: false, revokedAt: null },
      ],
    };
    render({ getIep: { query: async () => declinedView }, signAsRole: { mutate: vi.fn() }, revokeSignature: { mutate: vi.fn() } } as unknown as IepClient);
    await waitFor(() => expect(screen.getByText("Sign-off")).toBeTruthy());
    expect(screen.getByText("The family declined this IEP.")).toBeTruthy();
    expect(screen.getAllByText("Declined")).toHaveLength(2); // the pill + pat's roster row
    expect(screen.queryByText(/is in effect/)).toBeNull();
  });

  it("an IEP in effect WITH EXCEPTIONS reads the §300.300 partial-consent state plainly", async () => {
    const exceptionsView: IepView = {
      ...VIEW,
      state: "active_with_exceptions",
      signingOpen: false,
      allSigned: true,
      signatures: [
        { partyId: "pat", role: "parent", signedAt: "2026-05-22T10:00:00.000Z", posture: "agree_with_exceptions", signedVersionN: 2, stale: false, revokedAt: null },
        { partyId: "casey", role: "case_manager", signedAt: "2026-05-22T11:00:00.000Z", posture: "agree", signedVersionN: 2, stale: false, revokedAt: null },
      ],
    };
    render({ getIep: { query: async () => exceptionsView }, signAsRole: { mutate: vi.fn() }, revokeSignature: { mutate: vi.fn() } } as unknown as IepClient);
    await waitFor(() => expect(screen.getByText("Sign-off")).toBeTruthy());
    expect(screen.getByText("This IEP is in effect — with noted exceptions.")).toBeTruthy();
    expect(screen.getByText("In effect — with exceptions")).toBeTruthy(); // the pill
  });

  it("signs as the viewer's role with the chosen posture", async () => {
    const signMock = vi.fn(async () => VIEW);
    render(fakeClient(signMock));
    await waitFor(() => expect(screen.getByRole("button", { name: /Sign as case manager/ })).toBeTruthy());
    fireEvent.click(screen.getByRole("button", { name: /Sign as case manager/ }));
    await waitFor(() => expect(signMock).toHaveBeenCalledWith({ iepId: "iep-1", role: "case_manager", posture: "agree" }));
  });
});
