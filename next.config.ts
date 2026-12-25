import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Cache Components (PPR) is the new Next 16 default, but it requires every
  // runtime-data access (cookies/auth/per-user DB reads) to be wrapped in
  // Suspense or `use cache`. PassN400 is almost entirely personalized,
  // per-user content with little to cache across users, so the added
  // ceremony isn't worth it for this MVP - use the traditional dynamic
  // rendering model instead (see caching-without-cache-components.md).
  poweredByHeader: false,
  // Old bookmarks: the general study tools were removed, and practice exams became practice tests.
  async redirects() {
    return [
      { source: "/courses/:courseId/tutor", destination: "/tutor", permanent: false },
      { source: "/courses/:path*", destination: "/start", permanent: false },
      { source: "/dashboard", destination: "/start", permanent: false },
      { source: "/library", destination: "/start", permanent: false },
      { source: "/practice-exams", destination: "/practice-tests", permanent: false },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // No other site may show these pages in a frame (clickjacking).
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // The microphone is for saying answers out loud (speech.tsx).
          { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=()" },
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
