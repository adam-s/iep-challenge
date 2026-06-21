import { jurisdictionSchema } from "@/data/source-types";
import type { PolicyWebScope } from "@/mastra/tools/policy-web-search-tool";
import { z } from "zod";

export type JurisdictionFilter = z.infer<typeof jurisdictionSchema> | "ALL";

export function policyWebScopeForJurisdiction(
  jurisdiction: JurisdictionFilter,
): PolicyWebScope {
  if (jurisdiction === "ALL") return "all";
  if (jurisdiction === "US") return "federal";
  if (
    jurisdiction === "MA" ||
    jurisdiction === "CA" ||
    jurisdiction === "LA" ||
    jurisdiction === "VA"
  ) {
    return jurisdiction;
  }
  return "federal";
}

export function webSearchInstructions(
  enabled: boolean,
  jurisdiction: JurisdictionFilter,
) {
  if (!enabled) {
    return "Web search is DISABLED for this request. Do NOT call search-policy-web. Answer from search-iep-passages and search-iep-sources only.";
  }

  const scope = policyWebScopeForJurisdiction(jurisdiction);
  if (jurisdiction !== "ALL" && jurisdiction !== "US" && scope === "federal") {
    return `Web search is ENABLED, but state-specific live web search is not configured for jurisdiction="${jurisdiction}". Prefer ingested passages first, use curated sources for state-specific guidance, and call search-policy-web with scope="federal" only when live federal guidance is needed.`;
  }

  return `Web search is ENABLED. Prefer ingested passages first, then call search-policy-web with scope="${scope}" for live federal/state guidance when needed.`;
}
