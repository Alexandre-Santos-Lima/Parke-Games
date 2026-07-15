import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Lean production image: Next emits a self-contained server at .next/standalone.
  output: "standalone",
  // lib/pygbag/template.html is read from disk at request time (never imported),
  // so file tracing cannot discover it on its own.
  outputFileTracingIncludes: {
    "/api/games/**": ["./lib/pygbag/template.html"],
  },
};

export default nextConfig;
