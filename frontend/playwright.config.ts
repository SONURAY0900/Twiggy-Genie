import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests",
  use: {
    baseURL: "http://127.0.0.1:5174",
    channel: process.platform === "win32" ? "msedge" : undefined,
  },
  webServer: [
    {
      command:
        process.platform === "win32"
          ? ".venv\\Scripts\\python.exe -m uvicorn app.main:app --port 8010"
          : ".venv/bin/python -m uvicorn app.main:app --port 8010",
      // The browser suite must never send synthetic credentials to hosted Auth.
      env: {
        FRONTEND_URL: "http://127.0.0.1:5174",
        SUPABASE_URL: "http://127.0.0.1:8011",
        SUPABASE_PUBLISHABLE_KEY: "browser-test",
      },
      cwd: "../backend",
      url: "http://127.0.0.1:8010/health",
    },
    {
      command: "npm run dev -- --mode playwright --host 127.0.0.1 --port 5174",
      env: {
        VITE_API_URL: "http://127.0.0.1:8010",
        VITE_SUPABASE_URL: "http://127.0.0.1:8010",
        VITE_SUPABASE_PUBLISHABLE_KEY: "browser-test",
      },
      url: "http://127.0.0.1:5174",
    },
  ],
});
