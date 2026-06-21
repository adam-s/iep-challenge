import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 3000,
    // proxy API calls to the backend app so the SPA and routes share an origin in dev
    proxy: {
      "/api": {
        target: process.env["BACKEND_URL"] ?? "http://localhost:7007",
        changeOrigin: true,
      },
    },
  },
});
