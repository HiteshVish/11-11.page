import type { NextConfig } from "next";

const restricted = [
  { key: "X-Robots-Tag", value: "noindex, nofollow, nosnippet" },
  { key: "Cache-Control", value: "private, no-store" },
];

const config: NextConfig = {
  devIndicators: false,
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          {
            key: "Content-Security-Policy",
            value:
              "object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'",
          },
        ],
      },
      { source: "/api/:path*", headers: restricted },
      { source: "/admin/:path*", headers: restricted },
      {
        source: "/:file(nebula.jpg|share.jpg|fonts/.*)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=604800, stale-while-revalidate=86400",
          },
        ],
      },
    ];
  },
};

export default config;
