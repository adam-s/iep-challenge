import { describe, expect, it } from "vitest";
import {
  ApiRegistry,
  identityApiRef,
  loggerApiRef,
  type IdentityApi,
  type LoggerApi,
  type Persona,
} from "@plugin/core";
import {
  getServerApi,
  runWithServerApi,
  tryGetServerApiScope,
} from "./serverApi.js";

function makeFakeIdentity(persona: Persona): IdentityApi {
  return {
    async getActivePersona() {
      return persona;
    },
    async listAvailablePersonas() {
      return [persona];
    },
  };
}

function makeNoopLogger(): LoggerApi {
  return { info() {}, warn() {}, error() {} };
}

describe("getServerApi (D-0039 §3)", () => {
  it("throws when called outside a scope", async () => {
    await expect(getServerApi(loggerApiRef)).rejects.toThrow(
      /no active server API scope/,
    );
  });

  it("reads singleton refs from the host registry", async () => {
    const host = new ApiRegistry();
    host.register(loggerApiRef, makeNoopLogger());
    const result = await runWithServerApi({ hostRegistry: host }, async () => {
      return await getServerApi(loggerApiRef);
    });
    expect(typeof result.info).toBe("function");
  });

  it("prefers a request-scoped impl over the singleton fallback", async () => {
    const requestPersona: Persona = {
      id: "p_alice",
      displayName: "Alice",
      kind: "special_ed_teacher",
    };
    const singletonPersona: Persona = {
      id: "p_default",
      displayName: "Default",
      kind: "auditor",
    };
    const host = new ApiRegistry();
    host.register(identityApiRef, makeFakeIdentity(singletonPersona));
    const requestRegistry = new ApiRegistry();
    requestRegistry.register(identityApiRef, makeFakeIdentity(requestPersona));
    const result = await runWithServerApi(
      { hostRegistry: host, requestRegistry },
      async () => {
        const identity = await getServerApi(identityApiRef);
        const persona = await identity.getActivePersona();
        return persona?.id;
      },
    );
    expect(result).toBe("p_alice");
  });

  it("falls through to the singleton when the request registry has no override", async () => {
    const persona: Persona = {
      id: "p_default",
      displayName: "Default",
      kind: "auditor",
    };
    const host = new ApiRegistry();
    host.register(identityApiRef, makeFakeIdentity(persona));
    const requestRegistry = new ApiRegistry();
    const result = await runWithServerApi(
      { hostRegistry: host, requestRegistry },
      async () => {
        const identity = await getServerApi(identityApiRef);
        return (await identity.getActivePersona())?.id;
      },
    );
    expect(result).toBe("p_default");
  });

  it("propagates the scope across an await boundary", async () => {
    const host = new ApiRegistry();
    host.register(loggerApiRef, makeNoopLogger());
    const result = await runWithServerApi(
      { hostRegistry: host },
      async () => {
        await new Promise((r) => setTimeout(r, 5));
        return await getServerApi(loggerApiRef);
      },
    );
    expect(typeof result.info).toBe("function");
  });

  it("isolates parallel scopes from each other", async () => {
    const host = new ApiRegistry();
    host.register(loggerApiRef, makeNoopLogger());

    const scopeA = new ApiRegistry();
    scopeA.register(
      identityApiRef,
      makeFakeIdentity({ id: "A", displayName: "A", kind: "special_ed_teacher" }),
    );
    const scopeB = new ApiRegistry();
    scopeB.register(
      identityApiRef,
      makeFakeIdentity({ id: "B", displayName: "B", kind: "special_ed_teacher" }),
    );

    const [resA, resB] = await Promise.all([
      runWithServerApi(
        { hostRegistry: host, requestRegistry: scopeA },
        async () => {
          await new Promise((r) => setTimeout(r, 10));
          return (
            await (await getServerApi(identityApiRef)).getActivePersona()
          )?.id;
        },
      ),
      runWithServerApi(
        { hostRegistry: host, requestRegistry: scopeB },
        async () => {
          await new Promise((r) => setTimeout(r, 5));
          return (
            await (await getServerApi(identityApiRef)).getActivePersona()
          )?.id;
        },
      ),
    ]);
    expect(resA).toBe("A");
    expect(resB).toBe("B");
  });

  it("tryGetServerApiScope returns undefined outside a scope", () => {
    expect(tryGetServerApiScope()).toBeUndefined();
  });

  it("tryGetServerApiScope returns the active scope inside", async () => {
    const host = new ApiRegistry();
    const inside = await runWithServerApi(
      { hostRegistry: host },
      async () => tryGetServerApiScope(),
    );
    expect(inside).toBeDefined();
    expect(inside?.hostRegistry).toBe(host);
  });
});
