/**
 * The exported StudentChangeMergeBoxBlueprint targets the student detail page's
 * `mergeBox` input (the "Change" tab), so the iep plugin contributes its sign box
 * without caseload importing iep. Guards the composition contract.
 */
import { describe, it, expect } from "vitest";
import { createElement } from "react";
import { coreExtensionData, type ExtensionDataValue } from "@keystone/frontend-plugin-api";
import { StudentChangeMergeBoxBlueprint } from "./index.js";

const fakeCtx = { node: { id: "x" }, apis: { get: () => undefined }, config: {}, inputs: {} } as never;

describe("StudentChangeMergeBoxBlueprint", () => {
  it("attaches to the student detail page's `mergeBox` input and yields a react element", () => {
    const ext = StudentChangeMergeBoxBlueprint.make({ name: "demo", params: { element: createElement("p", null, "box") } });
    expect(ext.kind).toBe("student-change-merge-box");
    expect(ext.attachTo).toEqual({ id: "page:caseload/student-detail", input: "mergeBox" });
    const out = [...ext.factory(fakeCtx)] as ExtensionDataValue[];
    expect(out[0]?.id).toBe(coreExtensionData.reactElement.id);
  });
});
