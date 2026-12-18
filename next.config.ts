import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async redirects() {
    return [
      { source: "/demo", destination: "/sites/demo/overview", permanent: false },
      { source: "/sites/:siteId", destination: "/sites/:siteId/overview", permanent: false },
    ];
  },
};

export default nextConfig;
