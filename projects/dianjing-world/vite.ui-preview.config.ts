import { mergeConfig } from "vite";
import config from "./vite.config.ts";

// Keep the deployed build and generated assets intact while reviewing the UI.
export default mergeConfig(config, {
  build: { outDir: "dist-ui-preview", copyPublicDir: false },
});
