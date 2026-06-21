import { createApiRef } from "@plugin/core";
import type { MatterApi } from "./api.js";

export const matterApiRef = createApiRef<MatterApi>({
  id: "plugin.matter",
});
