import { describe, expect, it } from "vitest";
import type { Persona } from "@plugin/core";
import { DevPersonaSwitcher, type AuthRequest } from "./index.js";

const directory: Persona[] = [
  { id: "fam1", kind: "family", displayName: "Pat (family)" },
  { id: "cm1", kind: "case_manager", displayName: "Casey (case manager)" },
  { id: "set1", kind: "special_ed_teacher", displayName: "Tia (sped teacher)" },
];

function reqWith(cookie?: string): AuthRequest {
  return {
    cookies: {
      get(name) {
        if (cookie === undefined) return undefined;
        if (name === "viewerId") return { value: cookie };
        return undefined;
      },
    },
  };
}

describe("DevPersonaSwitcher", () => {
  it("returns null when no cookie is set", async () => {
    const auth = DevPersonaSwitcher.fromArray(directory);
    expect(await auth.getCurrentPersona(reqWith())).toBeNull();
  });

  it("returns null when the cookie names an unknown id", async () => {
    const auth = DevPersonaSwitcher.fromArray(directory);
    expect(await auth.getCurrentPersona(reqWith("missing"))).toBeNull();
  });

  it("returns the persona record when the cookie names a directory id", async () => {
    const auth = DevPersonaSwitcher.fromArray(directory);
    const p = await auth.getCurrentPersona(reqWith("fam1"));
    expect(p).toEqual({ id: "fam1", kind: "family", displayName: "Pat (family)" });
  });

  it("requirePersona throws when no cookie is set", async () => {
    const auth = DevPersonaSwitcher.fromArray(directory);
    await expect(auth.requirePersona(reqWith())).rejects.toThrowError(
      /\/admin\/persona/,
    );
  });

  it("requirePersona returns the persona when cookie is valid", async () => {
    const auth = DevPersonaSwitcher.fromArray(directory);
    const p = await auth.requirePersona(reqWith("cm1"));
    expect(p.id).toBe("cm1");
  });

  it("listAvailablePersonas returns the directory", async () => {
    const auth = DevPersonaSwitcher.fromArray(directory);
    const list = await auth.listAvailablePersonas();
    expect(list.map((p) => p.id).sort()).toEqual(["cm1", "fam1", "set1"]);
  });

  it("buildPersonaCookieValue echoes id for a known persona", () => {
    const auth = DevPersonaSwitcher.fromArray(directory);
    expect(auth.buildPersonaCookieValue("set1")).toBe("set1");
  });

  it("buildPersonaCookieValue throws for unknown id", () => {
    const auth = DevPersonaSwitcher.fromArray(directory);
    expect(() => auth.buildPersonaCookieValue("nope")).toThrowError(
      /unknown persona "nope"/,
    );
  });

  it("respects a custom cookie name", async () => {
    const auth = DevPersonaSwitcher.fromArray(directory, {
      cookieName: "personaId",
    });
    const customReq: AuthRequest = {
      cookies: {
        get(name) {
          return name === "personaId" ? { value: "fam1" } : undefined;
        },
      },
    };
    const p = await auth.getCurrentPersona(customReq);
    expect(p?.id).toBe("fam1");
  });
});
