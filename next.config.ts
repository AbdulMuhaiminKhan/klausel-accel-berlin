import type { NextConfig } from "next";

const config: NextConfig = {
  // The photo benchmark reads data/photos at runtime, so ship it with the eval route.
  outputFileTracingIncludes: { "/api/eval": ["./data/photos/**"] },
  // The pitch deck is a static file in public/deck; serve it at /deck too.
  async rewrites() {
    return [{ source: "/deck", destination: "/deck/index.html" }];
  },
};

export default config;
