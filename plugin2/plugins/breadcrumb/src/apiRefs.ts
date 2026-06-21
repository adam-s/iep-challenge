import { createApiRef } from "@plugin/core";
import type { BreadcrumbApi } from "./types.js";

export const breadcrumbApiRef = createApiRef<BreadcrumbApi>({
  id: "plugin.breadcrumb",
});
