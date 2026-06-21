/**
 * Integration test: config drives the hello backend's behavior, proven over the
 * real boot + HTTP/tRPC path (createBackend → resolve config → coreServices.config
 * → index.ts builds the router from it → tRPC call). router.test passes
 * greetings/maxHits as params, so it can't catch a wiring bug in index.ts; this
 * does. Driven through the @keystone/backend-test-utils harness.
 */
import { describe, it, expect } from "vitest";
import { bootTestBackend } from "@keystone/backend-test-utils";
import { helloBackendPlugin, helloExtraGreetingsModule, type HelloRouter } from "./index.js";

const staff = { id: "casey", kind: "case_manager" } as const;

describe("hello backend — config drives behavior (HTTP integration)", () => {
  it("greets using a config-provided greeting and enforces the config maxHits cap", async () => {
    const t = await bootTestBackend({
      features: [helloBackendPlugin, helloExtraGreetingsModule],
      config: { hello: { greetings: ["CONFIGURED"], maxHits: 1 } },
    });
    try {
      const client = t.client<HelloRouter>("hello", staff);

      // The config-provided greeting reached the router (index.ts read coreServices.config).
      const after = await client.greet.mutate({ note: "hi" });
      expect(after.greeting).toContain("CONFIGURED");

      // maxHits:1 from config is enforced; the cumulative cap survives a reset.
      await client.reset.mutate();
      await expect(client.greet.mutate({ note: "again" })).rejects.toThrow(/limit reached/i);
    } finally {
      await t.stop();
    }
  });
});
