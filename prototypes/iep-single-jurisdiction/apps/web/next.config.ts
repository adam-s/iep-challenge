import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";

const nextConfig: NextConfig = {
  transpilePackages: ["@iep/ui", "@iep/domain", "@iep/data"],
  compiler: {
    // Strip named-action registry attributes from production builds only.
    // They exist so the control-room orchestrator can target user-meaningful
    // actions in workflow JSON without coupling to CSS selectors. Zero
    // bytes shipped to families. In dev the attributes MUST remain in the
    // DOM so the control-room can drive workflows against `next dev`.
    reactRemoveProperties: isProd
      ? {
          properties: ["^data-act$", "^data-intent$", "^data-subject$", "^data-shows$"],
        }
      : false,
  },
};

export default nextConfig;
