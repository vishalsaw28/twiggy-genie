import process from "node:process";

const local = process.env.NODE_ENV === "development" ? "http://localhost:4000" : "";

export default {
  devIndicators: false,
  poweredByHeader: false,
  experimental: { cpus: 2 },
  env: {
    NEXT_PUBLIC_API_URL:
      process.env.VERCEL === "1" ? "" : (process.env.NEXT_PUBLIC_API_URL ?? local),
  },
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
          { key: "X-Content-Type-Options", value: "nosniff" },
        ],
      },
    ];
  },
};
