// Headless test of the inboxView selector — the payoff of pulling the page's
// business logic into a pure function (component-logic-separation.md): assert
// the view model without rendering React. The selector's only React-shaped
// dependency is PageRenderContext, which is just { getApi, searchParams } —
// faked here, with a chosen persona injected for identityApiRef.
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { beforeEach, describe, expect, it } from "vitest";
import {
  identityApiRef,
  type AccessPrincipal,
  type ApiRef,
} from "@plugin/core";
import { createTestHost, type HostInstance } from "@plugin/runtime";
import type { PageRenderContext } from "@plugin/ui";
import breadcrumbPlugin from "@plugin/plugin-breadcrumb";
import directoryPlugin from "@plugin/plugin-directory";
import documentPlugin from "@plugin/plugin-document";
import iepPlugin from "@plugin/plugin-iep";
import matterPlugin from "@plugin/plugin-matter";
import messagesPlugin from "@plugin/plugin-messages";
import pwnPlugin from "@plugin/plugin-pwn";
import workflowPlugin from "@plugin/plugin-workflow";
import { inboxView } from "@plugin/plugin-messages";

const CASEY: AccessPrincipal = { personId: "casey-liu", kind: "case_manager" };

async function boot(): Promise<HostInstance> {
  const sqlite = new Database(":memory:");
  sqlite.pragma("foreign_keys = ON");
  const { host } = await createTestHost({
    plugins: [
      breadcrumbPlugin,
      matterPlugin,
      workflowPlugin,
      documentPlugin,
      iepPlugin,
      directoryPlugin,
      messagesPlugin,
      pwnPlugin,
    ],
    dbClient: drizzle(sqlite),
  });
  return host;
}

// Fake PageRenderContext: real host APIs, except identity returns the chosen
// persona (boot.ts wires identity from a cookie; tests inject it directly).
function ctxFor(
  host: HostInstance,
  personaId: string | null,
  search = "",
): PageRenderContext {
  const persona =
    personaId === null
      ? undefined
      : { id: personaId, kind: "family", displayName: "Pat Rivera" };
  const identity = { getActivePersona: async () => persona };
  return {
    searchParams: new URLSearchParams(search),
    getApi: async (ref: ApiRef<unknown>) =>
      ref === identityApiRef ? identity : host.apiRegistry.get(ref),
  } as unknown as PageRenderContext;
}

describe("inboxView selector (headless)", () => {
  let host: HostInstance;
  beforeEach(async () => {
    host = await boot();
  });

  it("no active persona → kind 'no-persona'", async () => {
    const vm = await inboxView(ctxFor(host, null));
    expect(vm.kind).toBe("no-persona");
  });

  it("a persona with no params → ready, placeholder detail", async () => {
    const vm = await inboxView(ctxFor(host, "pat-rivera"));
    expect(vm.kind).toBe("ready");
    if (vm.kind !== "ready") return;
    expect(vm.detail.kind).toBe("placeholder");
    expect(Array.isArray(vm.rows)).toBe(true);
  });

  it("compose=1 → composer detail with matter team candidates", async () => {
    const vm = await inboxView(
      ctxFor(host, "pat-rivera", "compose=1&matter=demo-001"),
    );
    expect(vm.kind).toBe("ready");
    if (vm.kind !== "ready" || vm.detail.kind !== "composer") {
      throw new Error("expected composer detail");
    }
    expect(vm.detail.composer.matterId).toBe("demo-001");
    expect(vm.detail.composer.candidates.length).toBeGreaterThan(0);
  });

  it("a message sent to the viewer appears as a thread row, and opening it yields the bubble", async () => {
    const send = await host.serverActionRegistry.run<{
      readonly threadRootId: string;
    }>(
      "messages.send",
      {
        matterId: "demo-001",
        recipientPartyIds: ["pat-rivera"],
        body: "Reminder about Friday's meeting.",
      },
      { actor: CASEY.personId, principal: CASEY },
    );
    if (!send.ok) throw new Error("setup: " + send.error);

    const list = await inboxView(ctxFor(host, "pat-rivera"));
    if (list.kind !== "ready") throw new Error("expected ready");
    const row = list.rows.find((r) => r.rootId === send.value.threadRootId);
    expect(row).toBeDefined();
    expect(row?.direction).toBe("From");

    const open = await inboxView(
      ctxFor(host, "pat-rivera", `thread=${send.value.threadRootId}`),
    );
    if (open.kind !== "ready" || open.detail.kind !== "thread") {
      throw new Error("expected thread detail");
    }
    expect(open.detail.bubbles).toHaveLength(1);
    expect(open.detail.bubbles[0]?.bodyText).toContain("Friday");
  });
});
