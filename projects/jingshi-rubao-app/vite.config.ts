import { defineConfig } from "vite";

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        main: "index.html",
        rights: "rights.html",
        workbench: "workbench.html",
      },
    },
  },
  server: {
    port: 8791,
    strictPort: true,
  },
  preview: {
    port: 8792,
    strictPort: true,
  },
});
