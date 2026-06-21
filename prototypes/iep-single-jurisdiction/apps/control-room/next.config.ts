import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@iep/ui", "@iep/domain", "@iep/data"],
};

export default nextConfig;
