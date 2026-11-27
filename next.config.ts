import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Azure Speech SDK dùng API riêng của Node (ws, fs), để Node require trực tiếp thay vì bundle.
  serverExternalPackages: ["microsoft-cognitiveservices-speech-sdk"],
  // Web học English for Product Designers (learn-app/) build ra public/learn/index.html.
  // /learn không có dấu chấm nên vẫn đi qua src/proxy.ts (bắt đăng nhập) trước khi rewrite.
  async rewrites() {
    return [{ source: "/learn", destination: "/learn/index.html" }];
  },
  // Cho phép mở bản dev từ thiết bị khác trong mạng LAN (vd. điện thoại qua 192.168.x.x).
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*"],
  // Ảnh đại diện của tài khoản Google
  images: {
    remotePatterns: [{ protocol: "https", hostname: "lh3.googleusercontent.com" }],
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
