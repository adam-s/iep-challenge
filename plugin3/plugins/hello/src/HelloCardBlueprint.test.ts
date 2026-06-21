import { describe, it, expect } from "vitest";
import { createElement } from "react";
import { coreExtensionData, type ExtensionDataValue } from "@keystone/frontend-plugin-api";
import { HelloCardBlueprint } from "./index.js";

const fakeCtx = { node: { id: "x" }, apis: { get: () => undefined }, config: {}, inputs: {} } as never;

describe("HelloCardBlueprint", () => {
  it("attaches a card to the hello page's `cards` input and yields a react element", () => {
    const ext = HelloCardBlueprint.make({
      name: "demo",
      params: { element: createElement("p", null, "a card") },
    });
    expect(ext.kind).toBe("hello-card");
    expect(ext.attachTo).toEqual({ id: "page:hello/home", input: "cards" });
    const out = [...ext.factory(fakeCtx)] as ExtensionDataValue[];
    expect(out[0]?.id).toBe(coreExtensionData.reactElement.id);
  });
});
