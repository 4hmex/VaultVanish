import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    serverActions: { bodySizeLimit: "6mb" },
    staleTimes: { dynamic: 180 },
  },
};

export default nextConfig;
