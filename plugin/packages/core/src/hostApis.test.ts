import { describe, expect, it } from "vitest";
import {
  identityApiRef,
  requestContextApiRef,
  loggerApiRef,
  type IdentityApi,
  type RequestContextApi,
  type LoggerApi,
  type Persona,
} from "./hostApis.js";
import { ApiRegistry } from "./apiRegistry.js";

describe("canonical host-service ApiRefs (D-0039 §7)", () => {
  it("identityApiRef exports with the documented id", () => {
    expect(identityApiRef.id).toBe("core.identity");
  });

  it("requestContextApiRef exports with the documented id", () => {
    expect(requestContextApiRef.id).toBe("core.requestContext");
  });

  it("loggerApiRef exports with the documented id", () => {
    expect(loggerApiRef.id).toBe("core.logger");
  });

  it("an IdentityApi impl registers + reads back through ApiRegistry", async () => {
    const registry = new ApiRegistry();
    const fakePersona: Persona = {
      id: "p_alice",
      displayName: "Alice",
      kind: "special_ed_teacher",
    };
    const impl: IdentityApi = {
      async getActivePersona() {
        return fakePersona;
      },
      async listAvailablePersonas() {
        return [fakePersona];
      },
    };
    registry.register(identityApiRef, impl);
    const resolved = registry.get(identityApiRef);
    const active = await resolved.getActivePersona();
    expect(active?.id).toBe("p_alice");
    expect((await resolved.listAvailablePersonas())).toHaveLength(1);
  });

  it("a RequestContextApi impl registers + reads back through ApiRegistry", () => {
    const registry = new ApiRegistry();
    const impl: RequestContextApi = {
      pathname: "/meetings/m1",
      searchParams: new URLSearchParams("tab=audit"),
      cookie(name) {
        return name === "persona" ? "p_alice" : undefined;
      },
      header(name) {
        return name === "x-trace-id" ? "abc" : undefined;
      },
    };
    registry.register(requestContextApiRef, impl);
    const resolved = registry.get(requestContextApiRef);
    expect(resolved.pathname).toBe("/meetings/m1");
    expect(resolved.searchParams.get("tab")).toBe("audit");
    expect(resolved.cookie("persona")).toBe("p_alice");
    expect(resolved.header("x-trace-id")).toBe("abc");
  });

  it("a LoggerApi impl registers + reads back through ApiRegistry", () => {
    const calls: { level: string; message: string }[] = [];
    const impl: LoggerApi = {
      info(message) {
        calls.push({ level: "info", message });
      },
      warn(message) {
        calls.push({ level: "warn", message });
      },
      error(message) {
        calls.push({ level: "error", message });
      },
    };
    const registry = new ApiRegistry();
    registry.register(loggerApiRef, impl);
    const log = registry.get(loggerApiRef);
    log.info("hello");
    log.warn("watch out");
    expect(calls).toEqual([
      { level: "info", message: "hello" },
      { level: "warn", message: "watch out" },
    ]);
  });
});
