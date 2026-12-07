import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // pg resolves pg-cloudflare through its `workerd` export condition, which Next's
  // Node tracing maps to the browser stub (dist/empty.js). The Workers bundle needs
  // the real TCP socket shim, so include it explicitly for every route.
  outputFileTracingIncludes: {
    "/*": [
      "./node_modules/pg-cloudflare/dist/index.js",
      "./node_modules/pg-cloudflare/esm/index.mjs",
    ],
  },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
