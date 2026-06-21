/**
 * The exported ThreadMergeBoxBlueprint targets the thread page's `mergeBox` slot,
 * so the iep plugin (or any contributor) drops a box below the conversation without
 * importing messages' internals. Guards the composition contract.
 */
import { describe, it, expect } from "vitest";
import { createElement } from "react";
import { coreExtensionData, type ExtensionDataValue } from "@keystone/frontend-plugin-api";
import { ThreadMergeBoxBlueprint } from "./index.js";

const fakeCtx = { node: { id: "x" }, apis: { get: () => undefined }, config: {}, inputs: {} } as never;

describe("ThreadMergeBoxBlueprint", () => {
  it("attaches to the thread page's `mergeBox` input and yields a react element", () => {
    const ext = ThreadMergeBoxBlueprint.make({ name: "demo", params: { element: createElement("p", null, "box") } });
    expect(ext.kind).toBe("thread-merge-box");
    expect(ext.attachTo).toEqual({ id: "page:messages/thread", input: "mergeBox" });
    const out = [...ext.factory(fakeCtx)] as ExtensionDataValue[];
    expect(out[0]?.id).toBe(coreExtensionData.reactElement.id);
  });
});
