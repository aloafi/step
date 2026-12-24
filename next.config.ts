import type { NextConfig } from "next";
const config: NextConfig = {
  poweredByHeader: false,
  // addresses a student may type by hand
  async redirects() {
    return [
      { source: "/:s(reading|grammar|listening|vocabulary)", destination: "/s/:s", permanent: false },
      { source: "/:s(vocab|synonyms|words)", destination: "/s/vocabulary", permanent: false },
      { source: "/:s(exam|test)", destination: "/mock", permanent: false },
    ];
  },
  async headers() {
    return [
      { source: "/(.*)", headers: [{ key: "X-Content-Type-Options", value: "nosniff" }, { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" }, { key: "X-Frame-Options", value: "DENY" }] },
      { source: "/figures/(.*)", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
    ];
  },
};
export default config;
