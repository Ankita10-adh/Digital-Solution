import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// In dev, /api and /media are proxied to Django, so cookies stay same-origin (no CORS headaches).
export default defineConfig({
  plugins: [react()],
  // Integration tests: run the Django server (with `seed_demo`) first, then `npm test`.
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: "./src/test/setup.js",
    testTimeout: 20000,
    env: { VITE_API_URL: "http://localhost:8000/api" },
    environmentOptions: { jsdom: { url: "http://localhost:5173" } },
    fileParallelism: false,
  },
  server: {
    port: 5173,
    proxy: {
      "/api": "http://localhost:8000",
      "/media": "http://localhost:8000",
    },
  },
});
