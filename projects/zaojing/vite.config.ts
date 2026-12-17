import { defineConfig, loadEnv, type Plugin } from "vite";
import { handleApiRequest } from "./server/api.ts";

function zaojingApi(): Plugin {
  return {
    name: "zaojing-api",
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        void handleApiRequest(request, response)
          .then((handled) => {
            if (!handled) next();
          })
          .catch(next);
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const environment = loadEnv(mode, process.cwd(), "");
  if (!process.env.SHL_OPEN_DATA_API_KEY && environment.SHL_OPEN_DATA_API_KEY) {
    process.env.SHL_OPEN_DATA_API_KEY = environment.SHL_OPEN_DATA_API_KEY;
  }
  return { plugins: [zaojingApi()] };
});
