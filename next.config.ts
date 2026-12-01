import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The public page URL is `domain.com/@username`. Next.js reserves the
  // `@` prefix for parallel-route slots, so the at-prefixed URL is
  // rewritten internally to the plain dynamic route while the address
  // bar keeps showing `/@username`.
  async rewrites() {
    return {
      beforeFiles: [
        { source: "/@:username", destination: "/:username" },
        {
          source: "/@:username/:rest*",
          destination: "/:username/:rest*",
        },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
