import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    globals: false,
    // Entorno determinista para los tests: no dependemos del `.env` real ni de
    // una base de datos en marcha (los tests inyectan sus propias dependencias).
    // Se definen también las variables de Hexclave para que `buildApp()` resuelva
    // una configuración de auth completa sin leer el `.env` del desarrollador.
    env: {
      NODE_ENV: "test",
      LOG_LEVEL: "silent",
      DATABASE_URL: "postgresql://test:test@127.0.0.1:5432/personal_os_test",
      SUPABASE_URL: "https://abc.supabase.co",
    },
  },
});
