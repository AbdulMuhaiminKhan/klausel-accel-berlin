import type { NextConfig } from "next";

const config: NextConfig = {
  // The photo benchmark reads data/photos at runtime, so ship it with the eval route.
  outputFileTracingIncludes: { "/api/eval": ["./data/photos/**"] },
};

export default config;
