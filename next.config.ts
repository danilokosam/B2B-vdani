import type { NextConfig } from "next";
import { SECURITY_HEADERS } from "./src/shared/config/security-headers";

const nextConfig: NextConfig = {
  cacheComponents: true,
  async headers() {
    return [{ source: "/:path*", headers: [...SECURITY_HEADERS] }];
  },
  partialPrefetching: true,
  // Do not advertise the framework in response headers.
  poweredByHeader: false,
  // The manual PDFs embed the screenshots, read from disk by the route (ADR-0034).
  outputFileTracingIncludes: { "/manuales/[id]": ["./public/manuales/**/*.png"] },
  experimental: {
    // Product image uploads go through a Server Action (max 4 MB image, ADR-0016).
    // Stays below Vercel's 4.5 MB request body limit.
    serverActions: { bodySizeLimit: "4.4mb" },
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
