import { describe, it, expect } from "vitest";
import { createElement } from "react";
import { createApiRef, useApi, useRouteRef, createRouteRef } from "@keystone/frontend-plugin-api";
import { renderInApp } from "./index.js";

const clockRef = createApiRef<{ now(): string }>().with({ id: "test.clock" });
const someRoute = createRouteRef();

function Probe() {
  const clock = useApi(clockRef);
  const link = useRouteRef(someRoute);
  return createElement("div", null, `${clock.now()} @ ${link(undefined)}`);
}

describe("renderInApp", () => {
  it("injects stubbed apis and resolves route refs permissively", () => {
    const { getByText } = renderInApp(createElement(Probe), {
      apis: [[clockRef, { now: () => "12:00" }]],
    });
    expect(getByText("12:00 @ #")).toBeTruthy();
  });
});
