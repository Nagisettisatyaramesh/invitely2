import type { NextConfig } from "next";

const backend = (process.env.BACKEND_URL || "http://localhost:8787").replace(/\/$/, "");

const nextConfig: NextConfig = {
  devIndicators: false,
  // A self-contained server build for the VPS image.
  output: "standalone",
  // npm run dev builds into .next-dev, so a production build (into .next) can never
  // overwrite the files a running dev server is serving.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // The browser talks to the Go backend on the same origin, so its session and CSRF
  // cookies work as-is. In production the reverse proxy sends /api/v1 straight to Go.
  async rewrites() {
    return [{ source: "/api/v1/:path*", destination: `${backend}/api/v1/:path*` }];
  },
};

export default nextConfig;
