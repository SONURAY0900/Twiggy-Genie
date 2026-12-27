import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";

export default defineConfig(({ mode }) => ({
  cacheDir: mode === "playwright" ? "node_modules/.vite-playwright" : undefined,
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  server: {
    strictPort: true,
    warmup: {
      clientFiles: [
        "./src/main.tsx",
        "./src/pages/Home.tsx",
        "./src/pages/Login.tsx",
      ],
    },
    proxy: {
      "/api": {
        target:
          loadEnv(mode, process.cwd(), "VITE_API_URL").VITE_API_URL ||
          "http://127.0.0.1:8000",
        changeOrigin: true,
      },
    },
  },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: "supabase", test: /node_modules[\\/]@supabase/ },
            {
              name: "react-core",
              test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/,
            },
          ],
        },
      },
    },
  },
}));
