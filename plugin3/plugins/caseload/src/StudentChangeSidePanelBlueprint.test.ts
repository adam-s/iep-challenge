/**
 * The exported StudentChangeSidePanelBlueprint targets the student detail page's
 * `sidePanel` input (the Change tab's right rail), so the iep plugin contributes
 * its side panel without caseload importing iep. Guards the composition contract.
 */
import { describe, it, expect } from "vitest";
import { createElement } from "react";
import { coreExtensionData, type ExtensionDataValue } from "@keystone/frontend-plugin-api";
import { StudentChangeSidePanelBlueprint } from "./index.js";

const fakeCtx = { node: { id: "x" }, apis: { get: () => undefined }, config: {}, inputs: {} } as never;

describe("StudentChangeSidePanelBlueprint", () => {
  it("attaches to the student detail page's `sidePanel` input and yields a react element", () => {
    const ext = StudentChangeSidePanelBlueprint.make({ name: "demo", params: { element: createElement("p", null, "panel") } });
    expect(ext.kind).toBe("student-change-side-panel");
    expect(ext.attachTo).toEqual({ id: "page:caseload/student-detail", input: "sidePanel" });
    const out = [...ext.factory(fakeCtx)] as ExtensionDataValue[];
    expect(out[0]?.id).toBe(coreExtensionData.reactElement.id);
  });
});
