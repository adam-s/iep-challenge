import { describe, expect, it } from "vitest";
import {
  policyWebScopeForJurisdiction,
  webSearchInstructions,
} from "./chat-options";

describe("chat web-search options", () => {
  it("maps jurisdiction filters to policy-web scopes", () => {
    expect(policyWebScopeForJurisdiction("ALL")).toBe("all");
    expect(policyWebScopeForJurisdiction("US")).toBe("federal");
    expect(policyWebScopeForJurisdiction("MA")).toBe("MA");
    expect(policyWebScopeForJurisdiction("CA")).toBe("CA");
    expect(policyWebScopeForJurisdiction("LA")).toBe("LA");
    expect(policyWebScopeForJurisdiction("VA")).toBe("VA");
    expect(policyWebScopeForJurisdiction("NY")).toBe("federal");
  });

  it("emits explicit disabled and unsupported-state instructions", () => {
    expect(webSearchInstructions(false, "ALL")).toContain(
      "Web search is DISABLED",
    );
    expect(webSearchInstructions(true, "NY")).toContain(
      'state-specific live web search is not configured for jurisdiction="NY"',
    );
    expect(webSearchInstructions(true, "NY")).toContain('scope="federal"');
    expect(webSearchInstructions(true, "US")).toContain('scope="federal"');
    expect(webSearchInstructions(true, "MA")).toContain('scope="MA"');
  });
});
