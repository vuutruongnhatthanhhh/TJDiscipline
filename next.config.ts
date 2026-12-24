import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [{ source: "/checklist", destination: "/focus", permanent: true }];
  },
};

export default nextConfig;
