import { defineConfig } from "@playwright/test";

export default defineConfig({
  testMatch: "chat.spec.ts",
  workers: 1,
  reporter: "line",
  use: { baseURL: "http://127.0.0.1:3300" },
  webServer: [
    {
      cwd: __dirname + "/../apps/api",
      command: "node --import tsx ../../scripts/browserApi.ts",
      url: "http://127.0.0.1:4300/ready",
    },
    {
      cwd: __dirname + "/../apps/web",
      command: "node ../../node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3300",
      env: { NODE_ENV: "production", API_INTERNAL_URL: "http://127.0.0.1:4300" },
      url: "http://127.0.0.1:3300/chat",
    },
  ],
});
