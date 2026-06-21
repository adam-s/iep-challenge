// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import {
  ApiRegistry,
  identityApiRef,
  type ApiRef,
  type ExtensionDefinition,
  type Persona,
} from "@plugin/core";
import { PageBlueprint } from "./blueprints.js";
import { routeDataRef, type RouteData } from "./coreExtensionData.js";

function resolveOutputs(ext: ExtensionDefinition): readonly unknown[] {
  // Each blueprint's factory takes a ResolvedInputs and returns
  // ExtensionDataValue[]. The Page/NavItem blueprints declare no
  // inputs, so resolution is purely a factory call with an empty
  // inputs object.
  type Factory = (ctx: {
    inputs: Record<string, unknown>;
  }) => readonly { ref: { id: string }; value: unknown }[];
  const factory = (ext as unknown as { factory: Factory }).factory;
  return factory({ inputs: {} });
}

function pickRouteData(ext: ExtensionDefinition): RouteData {
  for (const out of resolveOutputs(ext) as readonly {
    ref: { id: string };
    value: unknown;
  }[]) {
    if (out.ref.id === routeDataRef.id) return out.value as RouteData;
  }
  throw new Error("PageBlueprint did not emit routeDataRef");
}

describe("PageBlueprint.create (D-0039 §6)", () => {
  it("accepts the trivial `element` form and emits a RouteData", () => {
    const ext = PageBlueprint.create({
      name: "audiences",
      path: "/admin/audiences",
      title: "Audiences",
      element: createElement("div", null, "page-body"),
    });
    const data = pickRouteData(ext);
    expect(data.path).toBe("/admin/audiences");
    expect(data.title).toBe("Audiences");
    expect(data.element).toBeDefined();
    expect(data.render).toBeUndefined();
  });

  it("accepts the context-aware `render(ctx)` form and emits a RouteData", () => {
    const ext = PageBlueprint.create({
      name: "meeting-detail",
      path: "/meetings/:meetingId",
      title: "Meeting",
      render: async (ctx) =>
        createElement("div", null, `meeting:${ctx.params["meetingId"]}`),
    });
    const data = pickRouteData(ext);
    expect(data.path).toBe("/meetings/:meetingId");
    expect(data.element).toBeUndefined();
    expect(typeof data.render).toBe("function");
  });

  it("`render(ctx)` receives params and a working `getApi(ref)`", async () => {
    const persona: Persona = {
      id: "p_alice",
      displayName: "Alice",
      kind: "special_ed_teacher",
    };
    const apiRegistry = new ApiRegistry();
    apiRegistry.register(identityApiRef, {
      async getActivePersona() {
        return persona;
      },
      async listAvailablePersonas() {
        return [persona];
      },
    });
    const fakeGetApi = async <T,>(ref: ApiRef<T>): Promise<T> =>
      apiRegistry.get(ref);

    let observedPersonaId: string | undefined;
    let observedMeetingId: string | undefined;
    const ext = PageBlueprint.create({
      name: "meeting-detail",
      path: "/meetings/:meetingId",
      render: async (ctx) => {
        observedMeetingId = ctx.params["meetingId"];
        const identity = await ctx.getApi(identityApiRef);
        observedPersonaId = (await identity.getActivePersona())?.id;
        return createElement("div", null, "ok");
      },
    });
    const data = pickRouteData(ext);
    expect(data.render).toBeDefined();
    await data.render?.({
      params: { meetingId: "m1" },
      pathname: "/meetings/m1",
      searchParams: new URLSearchParams(),
      getApi: fakeGetApi,
    });
    expect(observedMeetingId).toBe("m1");
    expect(observedPersonaId).toBe("p_alice");
  });
});
