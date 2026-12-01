import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // 旧路径兼容重定向（路由命名依据官方开发文档标准化）：
  // /overview → /dashboard、/cjr → /timeline、/api/overview/stats → /api/dashboard/stats
  async redirects() {
    return [
      { source: "/overview", destination: "/dashboard", permanent: true },
      { source: "/cjr", destination: "/timeline", permanent: true },
      { source: "/api/overview/stats", destination: "/api/dashboard/stats", permanent: true },
    ];
  },
};

export default nextConfig;
