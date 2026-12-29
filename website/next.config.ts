import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");
const isDev = process.env.NODE_ENV === "development";

const nextConfig: NextConfig = {
  output: "standalone",
  // The ASCII hero mark is read from disk at request time, so keep the
  // plain .txt file in the standalone bundle.
  outputFileTracingIncludes: {
    "/**": ["./components/layout/logo/logo-ascii.txt"],
  },
  // Type-check runs in CI (`tsc --noEmit`), not in `next build`.
  // Type-checking inside the Docker build turns one missing
  // optional field into a hard deploy failure and doubles build
  // time on a 1-vCPU box.
  typescript: { ignoreBuildErrors: true },
  images: {
    qualities: [75, 90, 95],
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
  // eslint: { ignoreDuringBuilds: true },
  // LLM context: prod routes /api/v1, /docs, /health to FastAPI via
  // Traefik. `npm run dev` runs only Next.js, no Traefik - so a relative
  // fetch("/api/v1/...") 404s, while an absolute http://localhost:8000
  // hits FastAPI cross-origin and trips CORS. These rewrites give dev the
  // same same-origin proxy shape as prod. Skipped in prod and skipped
  // when an absolute NEXT_PUBLIC_API_BASE_URL is set on purpose.
  async rewrites() {
    if (!isDev) return [];
    const backend = process.env.DEV_BACKEND_URL || "http://localhost:8000";
    const mcp = process.env.DEV_MCP_URL || "http://localhost:8001";

    // Uploaded images/videos are written by FastAPI into its storage
    // dir and served from /order_files. In prod the website container
    // mounts that dir under public/, but `npm run dev` does not - proxy
    // it to the backend so editor media actually renders in development.
    const rewrites = [
      { source: "/order_files/:path*", destination: `${backend}/api/order_files/:path*` },
      // MCP over HTTP - same URL shape as prod (`https://.../mcp`),
      // so clients configured in dev against `http://localhost:3000/mcp`
      // work identically in prod against `https://unidoka.com/mcp`.
      { source: "/mcp", destination: `${mcp}/mcp` },
      { source: "/mcp/:path*", destination: `${mcp}/mcp/:path*` },
    ];

    // Always register the API proxy in dev. The browser usually calls the
    // API same-origin (apiBaseUrl() drops a baked-in localhost base when the
    // page is opened from another host), and that needs this rewrite. When
    // an absolute API base is configured and used, the rewrite simply goes
    // unused.
    rewrites.push(
      { source: "/api/v1/:path*", destination: `${backend}/api/v1/:path*` },
      { source: "/docs", destination: `${backend}/docs` },
      { source: "/docs/:path*", destination: `${backend}/docs/:path*` },
      { source: "/health", destination: `${backend}/health` },
    );

    return rewrites;
  },
  // LLM context: on a 1-CPU box, webpack spends most of its time
  // resolving barrel files. optimizePackageImports rewrites
  // `import { X } from "pkg"` into a deep import so only the used
  // modules are parsed. @phosphor-icons/react is the worst offender
  // in this repo (thousands of icons behind one entry point).
  experimental: {
    optimizePackageImports: [
      "@phosphor-icons/react",
      "recharts",
      "date-fns",
    ],
  },
};

export default withNextIntl(nextConfig);
