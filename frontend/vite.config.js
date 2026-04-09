// vite.config.js
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      // Forward REST calls to FastAPI
      "/telemetry": "http://localhost:8000",
      "/alerts":    "http://localhost:8000",
      "/ai":        "http://localhost:8000",
      "/health":    "http://localhost:8000",
      // WebSocket proxy
      "/ws": {
        target:    "ws://localhost:8000",
        ws:        true,
        changeOrigin: true,
      },
    },
  },
});
