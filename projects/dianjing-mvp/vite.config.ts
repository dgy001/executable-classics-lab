import { defineConfig } from "vite";

export default defineConfig({
  server: {
    port: 8791,
    proxy: {
      "/api": {
        target: "http://127.0.0.1:8787",
        changeOrigin: false,
      },
    },
  },
});
