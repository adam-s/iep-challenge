import { createTool } from "@mastra/core/tools";
import { z } from "zod";
import { DEBUG } from "@/lib/debug";

const TAVILY_ENDPOINT = "https://api.tavily.com/search";
const CACHE_TTL_MS = 10 * 60 * 1000;
export const WEB_SEARCH_ENABLED_CONTEXT_KEY = "webSearchEnabled";

export const policyWebScopeSchema = z.enum([
  "all",
  "federal",
  "MA",
  "CA",
  "LA",
  "VA",
]);
export type PolicyWebScope = z.infer<typeof policyWebScopeSchema>;

export const DOMAIN_SETS: Record<Exclude<PolicyWebScope, "all">, string[]> = {
  federal: [
    "ed.gov",
    "sites.ed.gov",
    "ecfr.gov",
    "idea.ed.gov",
    "studentprivacy.ed.gov",
    "ies.ed.gov",
    "gao.gov",
    "federalregister.gov",
    "supremecourt.gov",
  ],
  MA: ["doe.mass.edu", "mass.gov"],
  CA: ["cde.ca.gov"],
  LA: ["doe.louisiana.gov", "louisianabelieves.com"],
  VA: ["doe.virginia.gov"],
};

const PUBLISHER_BY_DOMAIN: Record<string, string> = {
  "ed.gov": "U.S. Department of Education",
  "sites.ed.gov": "U.S. Department of Education",
  "ecfr.gov": "Electronic Code of Federal Regulations",
  "idea.ed.gov": "U.S. Department of Education (IDEA)",
  "studentprivacy.ed.gov": "U.S. Department of Education (Student Privacy)",
  "ies.ed.gov": "Institute of Education Sciences",
  "gao.gov": "U.S. Government Accountability Office",
  "federalregister.gov": "Federal Register",
  "supremecourt.gov": "Supreme Court of the United States",
  "doe.mass.edu": "Massachusetts Department of Elementary and Secondary Education",
  "mass.gov": "Commonwealth of Massachusetts",
  "cde.ca.gov": "California Department of Education",
  "doe.louisiana.gov": "Louisiana Department of Education",
  "louisianabelieves.com": "Louisiana Department of Education",
  "doe.virginia.gov": "Virginia Department of Education",
};

export function domainsForScope(scope: PolicyWebScope): string[] {
  if (scope === "all") return Object.values(DOMAIN_SETS).flat();
  return DOMAIN_SETS[scope];
}

function hostMatchesDomain(host: string, domain: string): boolean {
  return host === domain || host.endsWith(`.${domain}`);
}

export function isPolicyUrlAllowed(url: string, scope: PolicyWebScope): boolean {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    return domainsForScope(scope).some((domain) =>
      hostMatchesDomain(host, domain),
    );
  } catch {
    return false;
  }
}

export function jurisdictionForDomain(host: string): string {
  for (const [scope, domains] of Object.entries(DOMAIN_SETS)) {
    if (domains.some((d) => hostMatchesDomain(host, d))) {
      return scope;
    }
  }
  return "OTHER";
}

export function publisherForDomain(host: string): string {
  for (const [d, p] of Object.entries(PUBLISHER_BY_DOMAIN)) {
    if (hostMatchesDomain(host, d)) return p;
  }
  return host;
}

type CacheEntry = { ts: number; result: unknown };
const cache = new Map<string, CacheEntry>();

function cacheKey(query: string, scope: PolicyWebScope, limit: number) {
  return `${scope}::${limit}::${query.toLowerCase().replace(/\s+/g, " ").trim()}`;
}

type TavilyResult = {
  title?: string;
  url?: string;
  content?: string;
  score?: number;
  published_date?: string;
};

export const policyWebSearchTool = createTool({
  id: "search-policy-web",
  description:
    "Live web search for special-education / IEP policy and guidance, restricted to allowlisted federal and state DOE domains (federal, MA, CA, LA, VA). Use this when the user asks about current state implementation, recently updated guidance, or anything not in the curated registry. Always cite the returned URL — do not paraphrase as if it were ground truth.",
  inputSchema: z.object({
    query: z
      .string()
      .min(1)
      .describe("Natural-language policy question."),
    scope: policyWebScopeSchema
      .default("all")
      .describe("Which jurisdiction's official sites to search."),
    limit: z.number().int().min(1).max(8).default(5),
  }),
  execute: async ({ query, scope, limit }, context) => {
    const sc: PolicyWebScope = scope ?? "all";
    const lim = limit ?? 5;
    const webSearchEnabled = context?.requestContext?.get(
      WEB_SEARCH_ENABLED_CONTEXT_KEY,
    ) as boolean | undefined;
    if (webSearchEnabled === false) {
      DEBUG("policy-web-search", "skip:disabled-by-request", () => ({
        query,
        scope: sc,
      }));
      return {
        query,
        scope: sc,
        results: [],
        error: "policy web search disabled for this request",
      };
    }

    const apiKey = process.env.TAVILY_API_KEY;
    if (!apiKey) {
      DEBUG("policy-web-search", "skip:no-key", () => ({ query, scope: sc }));
      return {
        query,
        scope: sc,
        results: [],
        error:
          "policy web search disabled: set TAVILY_API_KEY in the environment to enable",
      };
    }
    DEBUG("policy-web-search", "tavily:start", () => ({
      query,
      scope: sc,
      limit: lim,
    }));

    const key = cacheKey(query, sc, lim);
    const hit = cache.get(key);
    if (hit && Date.now() - hit.ts < CACHE_TTL_MS) {
      return hit.result;
    }

    const includeDomains = domainsForScope(sc);
    const body = {
      api_key: apiKey,
      query,
      search_depth: "advanced",
      include_domains: includeDomains,
      max_results: lim,
      include_answer: false,
      include_raw_content: false,
    };

    let res: Response;
    try {
      res = await fetch(TAVILY_ENDPOINT, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
    } catch (err) {
      DEBUG("policy-web-search", "tavily:network-error", () => ({
        query,
        scope: sc,
        error: (err as Error).message,
      }));
      return {
        query,
        scope: sc,
        results: [],
        error: `tavily request failed: ${(err as Error).message}`,
      };
    }
    if (!res.ok) {
      const body = (await res.text()).slice(0, 200);
      DEBUG("policy-web-search", "tavily:http-error", () => ({
        query,
        scope: sc,
        status: res.status,
        body,
      }));
      return {
        query,
        scope: sc,
        results: [],
        error: `tavily ${res.status}: ${body}`,
      };
    }
    const json = (await res.json()) as { results?: TavilyResult[] };
    const raw = json.results ?? [];

    const results = raw
      .filter(
        (r): r is TavilyResult & { url: string } =>
          typeof r.url === "string" && isPolicyUrlAllowed(r.url, sc),
      )
      .map((r) => {
        let host = "";
        try {
          host = new URL(r.url).hostname.replace(/^www\./, "");
        } catch {
          host = "";
        }
        return {
          title: r.title ?? r.url,
          url: r.url,
          publisher: publisherForDomain(host),
          jurisdiction: jurisdictionForDomain(host),
          snippet: (r.content ?? "").trim().slice(0, 600),
          publishedDate: r.published_date ?? null,
          score: r.score ?? null,
        };
      });

    const out = {
      query,
      scope: sc,
      count: results.length,
      results,
    };
    cache.set(key, { ts: Date.now(), result: out });
    DEBUG("policy-web-search", "tavily:ok", () => ({
      query,
      scope: sc,
      rawCount: raw.length,
      filteredCount: results.length,
      hosts: results
        .map((r) => {
          try {
            return new URL(r.url).hostname.replace(/^www\./, "");
          } catch {
            return "?";
          }
        })
        .slice(0, 5),
    }));
    return out;
  },
  toModelOutput: (output) => {
    const out = output as {
      query?: string;
      scope?: string;
      error?: string;
      results?: Array<{
        title: string;
        url: string;
        publisher: string;
        jurisdiction: string;
        snippet: string;
        publishedDate: string | null;
      }>;
    };
    if (out?.error) {
      return {
        type: "text" as const,
        value: `search-policy-web error: ${out.error}`,
      };
    }
    const list = out?.results ?? [];
    if (list.length === 0) {
      return {
        type: "text" as const,
        value: `search-policy-web: 0 results for "${out?.query ?? ""}" (scope=${out?.scope}).`,
      };
    }
    const lines = list.map((r, i) => {
      const date = r.publishedDate ? ` (${r.publishedDate})` : "";
      return `[${i + 1}] ${r.title} \u2014 ${r.publisher} \u00b7 ${r.jurisdiction}${date}\n   ${r.url}\n   ${r.snippet}`;
    });
    return {
      type: "text" as const,
      value: `search-policy-web: ${list.length} results for "${out?.query ?? ""}" (scope=${out?.scope})\n\n${lines.join("\n\n")}`,
    };
  },
});
