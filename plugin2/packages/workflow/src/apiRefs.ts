import { createApiRef } from "@plugin/core";
import type { WorkflowApi } from "./api.js";

export const workflowApiRef = createApiRef<WorkflowApi>({
  id: "plugin.workflow",
});
