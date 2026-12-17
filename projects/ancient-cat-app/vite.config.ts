import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
// @ts-expect-error The API middleware is intentionally shared as a plain Node ESM module.
import { createApiMiddleware } from "./server/api.mjs";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");

  return {
    plugins: [
      react(),
      {
        name: "ancient-cat-api",
        configureServer(server) {
          server.middlewares.use(createApiMiddleware(env));
        },
      },
    ],
    server: {
      port: 4178,
      strictPort: true,
    },
    preview: {
      port: 4178,
      strictPort: true,
    },
  };
});
