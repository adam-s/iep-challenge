import { describe, it, expect } from "vitest";
import { c } from "./schema.js";
import { projectFrontend } from "./visibility.js";

describe("projectFrontend — fail-closed visibility", () => {
  it("ships NOTHING by default (untagged config never reaches the SPA)", () => {
    const S = c.object({ dbPath: c.string(), port: c.number() });
    expect(projectFrontend(S, { dbPath: "/secret.sqlite", port: 7007 })).toEqual({});
  });

  it("ships only explicitly .frontend() leaves", () => {
    const S = c.object({
      banner: c.string().frontend(),
      apiToken: c.string(),
    });
    expect(projectFrontend(S, { banner: "Welcome", apiToken: "sk-123" })).toEqual({ banner: "Welcome" });
  });

  it("a .frontend() object ships its subtree, but .secret()/.backend() children are stripped", () => {
    const S = c.object({
      ui: c.object({
        title: c.string(),
        theme: c.string(),
        adminKey: c.string().secret(),
      }).frontend(),
    });
    expect(projectFrontend(S, { ui: { title: "T", theme: "dark", adminKey: "k" } })).toEqual({
      ui: { title: "T", theme: "dark" },
    });
  });

  it("a .frontend() list of objects strips secret item-fields from each item", () => {
    const S = c.object({
      links: c
        .list(c.object({ label: c.string(), url: c.string(), token: c.string().secret() }))
        .frontend(),
    });
    const out = projectFrontend(S, {
      links: [
        { label: "A", url: "/a", token: "t1" },
        { label: "B", url: "/b", token: "t2" },
      ],
    });
    expect(out).toEqual({ links: [{ label: "A", url: "/a" }, { label: "B", url: "/b" }] });
  });

  it("includes defaulted frontend values (projection runs on the validated value)", () => {
    const S = c.object({ banner: c.string().default("Hi").frontend() });
    expect(projectFrontend(S, S.validate({}))).toEqual({ banner: "Hi" });
  });

  it("F5: .secret() on a container SEALS its subtree — even a .frontend() descendant is withheld", () => {
    const S = c.object({
      creds: c
        .object({ publicId: c.string().frontend(), privateKey: c.string() })
        .secret(),
    });
    expect(projectFrontend(S, { creds: { publicId: "PUB", privateKey: "PRIV" } })).toEqual({});
  });
});
