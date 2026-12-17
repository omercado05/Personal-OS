import { defineConfig, mergeConfig } from "vitest/config";

import viteConfig from "./vite.config.ts";

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      // jsdom porque los componentes de Ionic y Vue necesitan un DOM; las reglas puras
      // también corren bien aquí y así hay un solo entorno.
      environment: "jsdom",
      include: ["src/**/*.test.ts"],
      globals: false,
      // Valores de relleno: los tests nunca deben depender del `.env` del desarrollador.
      env: {
        VITE_API_URL: "http://localhost:4000",
        VITE_SUPABASE_URL: "http://localhost:54321",
        VITE_SUPABASE_PUBLISHABLE_KEY: "test-publishable-key",
      },
    },
  }),
);
