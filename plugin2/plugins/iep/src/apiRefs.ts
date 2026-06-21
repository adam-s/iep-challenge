// API refs for the iep plugin. Lives in its own file so consumers
// inside the same package (e.g., DeadlinesPage) don't pull in the
// whole plugin manifest just to reference an ApiRef.

import { createApiRef } from "@plugin/core";
import type { ResolveTimelines } from "./deadlines.js";
import type { IepTimeline } from "./configSchema.js";
import type { IepApi } from "./iepApi.js";

export interface IepConfigApi {
  readonly resolveTimeline: ResolveTimelines;
  readonly listTimelines: () => readonly IepTimeline[];
}

export const iepConfigApiRef = createApiRef<IepConfigApi>({
  id: "plugin.iep.config",
});

export const iepApiRef = createApiRef<IepApi>({
  id: "plugin.iep.api",
});
