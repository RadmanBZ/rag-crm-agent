import type { NextConfig } from "next";

// Static export: the dashboard is a client-side app that talks to the API with a bearer token,
// so it can be served from a CDN (Render static site) with no server to cold-start.
const nextConfig: NextConfig = {
  output: "export",
  // Live demo on GitHub Pages is served under /<repo>.
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || undefined,
  trailingSlash: true,
  images: { unoptimized: true },
  devIndicators: false,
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
