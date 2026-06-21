import { definePlugin } from "@plugin/core";
import { Breadcrumb } from "./Breadcrumb.js";
import { breadcrumbApiRef } from "./apiRefs.js";
import type { BreadcrumbApi } from "./types.js";

const breadcrumbPlugin = definePlugin({
  id: "breadcrumb",
  version: "0.0.0",
  contributes: {
    apiRefs: [breadcrumbApiRef],
  },
  activate(ctx) {
    const api: BreadcrumbApi = {
      render: (segments) => <Breadcrumb segments={segments} />,
    };
    ctx.api.register(breadcrumbApiRef, api);
    ctx.logger.info("breadcrumb: api bound");
  },
});

export default breadcrumbPlugin;
export { breadcrumbApiRef } from "./apiRefs.js";
export type { BreadcrumbApi, BreadcrumbSegment } from "./types.js";
