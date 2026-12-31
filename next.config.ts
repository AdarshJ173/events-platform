import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cache Components is deliberately off: every page here depends on the
  // current time or the signed-in user, and unpublished events must answer
  // with a real 404 status rather than a streamed 200 shell.
  experimental: {
    serverActions: {
      // Banner (5 MB) + thumbnail (2 MB) + form fields.
      bodySizeLimit: "8mb",
    },
  },
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
        ],
      },
    ];
  },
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
