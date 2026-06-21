import { describe, expect, it } from "vitest";
import { createTestHost } from "@plugin/runtime";
import { definePlugin } from "@plugin/core";
import templatesPlugin, {
  templatesApiRef,
  templateFormattersExtensionPoint,
  interpolate,
} from "./index.js";

describe("interpolate (pure)", () => {
  it("substitutes simple placeholders", () => {
    expect(interpolate("Hi {{name}}!", { name: "Pat" })).toBe("Hi Pat!");
  });

  it("walks dotted paths", () => {
    expect(
      interpolate("{{student.firstName}} ({{student.id}})", {
        student: { firstName: "Sam", id: "s1" },
      }),
    ).toBe("Sam (s1)");
  });

  it("emits empty string for missing paths", () => {
    expect(interpolate("{{nope}}", {})).toBe("");
    expect(interpolate("{{a.b.c}}", { a: {} })).toBe("");
  });

  it("tolerates whitespace inside placeholders", () => {
    expect(interpolate("{{ name }}", { name: "Pat" })).toBe("Pat");
  });
});

describe("@plugin/plugin-templates — end-to-end", () => {
  const layers: ReadonlyArray<readonly [string, unknown]> = [
    [
      "district",
      {
        templates: [
          {
            id: "pwn_sent",
            bodies: [
              { audienceId: "", body: "PWN for {{student.firstName}}" },
              { audienceId: "family_plus_team", body: "{{actor.firstName}} sent a PWN for {{student.firstName}}" },
            ],
          },
        ],
      },
    ],
  ];

  it("activates and lists ids", async () => {
    const { host } = await createTestHost({
      plugins: [templatesPlugin],
      layers: [...layers],
    });
    const api = host.apiRegistry.get(templatesApiRef);
    expect(api.listIds()).toEqual(["pwn_sent"]);
  });

  it("render picks the exact audience body when present", async () => {
    const { host } = await createTestHost({
      plugins: [templatesPlugin],
      layers: [...layers],
    });
    const api = host.apiRegistry.get(templatesApiRef);
    const out = api.render({
      templateId: "pwn_sent",
      audienceId: "family_plus_team",
      vars: {
        actor: { firstName: "Casey" },
        student: { firstName: "Sam" },
      },
    });
    expect(out).toBe("Casey sent a PWN for Sam");
  });

  it('render falls back to the "" audience body when the requested one is missing', async () => {
    const { host } = await createTestHost({
      plugins: [templatesPlugin],
      layers: [...layers],
    });
    const api = host.apiRegistry.get(templatesApiRef);
    const out = api.render({
      templateId: "pwn_sent",
      audienceId: "missing_audience",
      vars: { student: { firstName: "Sam" } },
    });
    expect(out).toBe("PWN for Sam");
  });

  it("render throws for an unknown template id", async () => {
    const { host } = await createTestHost({
      plugins: [templatesPlugin],
      layers: [...layers],
    });
    const api = host.apiRegistry.get(templatesApiRef);
    expect(() =>
      api.render({ templateId: "missing", audienceId: "", vars: {} }),
    ).toThrowError(/unknown template "missing"/);
  });

  it("preview returns null for an unknown template id (no throw)", async () => {
    const { host } = await createTestHost({
      plugins: [templatesPlugin],
      layers: [...layers],
    });
    const api = host.apiRegistry.get(templatesApiRef);
    expect(
      api.preview({ templateId: "missing", audienceId: "", vars: {} }),
    ).toBeNull();
  });

  it("contributors to templateFormattersExtensionPoint post-process", async () => {
    const upperFormatter = definePlugin({
      id: "upper-formatter",
      version: "1",
      contributes: {
        contributesTo: [templateFormattersExtensionPoint],
      },
      activate(ctx) {
        ctx.extensionPoints.contribute(templateFormattersExtensionPoint, {
          name: "upper",
          format(input) {
            return input.toUpperCase();
          },
        });
      },
    });
    const { host } = await createTestHost({
      plugins: [templatesPlugin, upperFormatter],
      layers: [...layers],
    });
    const api = host.apiRegistry.get(templatesApiRef);
    const out = api.render({
      templateId: "pwn_sent",
      audienceId: "",
      vars: { student: { firstName: "Sam" } },
    });
    expect(out).toBe("PWN FOR SAM");
  });
});
