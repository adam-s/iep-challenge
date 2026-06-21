import { RequestContext } from "@mastra/core/request-context";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  domainsForScope,
  isPolicyUrlAllowed,
  jurisdictionForDomain,
  policyWebSearchTool,
  WEB_SEARCH_ENABLED_CONTEXT_KEY,
} from "./policy-web-search-tool";

describe("policyWebSearchTool", () => {
  const originalTavilyKey = process.env.TAVILY_API_KEY;

  afterEach(() => {
    process.env.TAVILY_API_KEY = originalTavilyKey;
    vi.unstubAllGlobals();
  });

  it("does not call Tavily when web search is disabled for the request", async () => {
    process.env.TAVILY_API_KEY = "test-key";
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const output = await policyWebSearchTool.execute!(
      { query: "idea discipline guidance", scope: "federal", limit: 1 },
      {
        requestContext: new RequestContext([
          [WEB_SEARCH_ENABLED_CONTEXT_KEY, false],
        ]),
      } as never,
    );

    expect(fetchMock).not.toHaveBeenCalled();
    expect(output).toMatchObject({
      query: "idea discipline guidance",
      scope: "federal",
      results: [],
      error: "policy web search disabled for this request",
    });
  });

  it("passes the scoped allowlist to Tavily and labels allowed results", async () => {
    process.env.TAVILY_API_KEY = "test-key";
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          results: [
            {
              title: "California IEP guidance",
              url: "https://www.cde.ca.gov/sp/se/ac/",
              content: "Official state guidance.",
              score: 0.8,
            },
          ],
        }),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const output = await policyWebSearchTool.execute!(
      { query: "california iep guidance", scope: "CA", limit: 3 },
      {
        requestContext: new RequestContext([
          [WEB_SEARCH_ENABLED_CONTEXT_KEY, true],
        ]),
      } as never,
    );

    const requestBody = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(requestBody.include_domains).toEqual(domainsForScope("CA"));
    expect(output).toMatchObject({
      query: "california iep guidance",
      scope: "CA",
      count: 1,
      results: [
        {
          publisher: "California Department of Education",
          jurisdiction: "CA",
          url: "https://www.cde.ca.gov/sp/se/ac/",
        },
      ],
    });
  });

  it("drops Tavily results outside the scoped allowlist", async () => {
    process.env.TAVILY_API_KEY = "test-key";
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          results: [
            {
              title: "Allowed",
              url: "https://www.cde.ca.gov/sp/se/ac/",
              content: "Official state guidance.",
            },
            {
              title: "Not allowed",
              url: "https://example.com/iep",
              content: "Untrusted result.",
            },
          ],
        }),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const output = await policyWebSearchTool.execute!(
      { query: "california iep guidance allowlist", scope: "CA", limit: 3 },
      {
        requestContext: new RequestContext([
          [WEB_SEARCH_ENABLED_CONTEXT_KEY, true],
        ]),
      } as never,
    );

    expect(output).toMatchObject({
      count: 1,
      results: [{ url: "https://www.cde.ca.gov/sp/se/ac/" }],
    });
    expect(isPolicyUrlAllowed("https://example.com/iep", "CA")).toBe(false);
  });

  it("maps allowlisted hostnames and subdomains to jurisdictions", () => {
    expect(jurisdictionForDomain("cde.ca.gov")).toBe("CA");
    expect(jurisdictionForDomain("www.cde.ca.gov")).toBe("CA");
    expect(jurisdictionForDomain("idea.ed.gov")).toBe("federal");
    expect(jurisdictionForDomain("example.com")).toBe("OTHER");
  });
});
