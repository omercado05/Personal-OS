// Configuración de la CLI de Prisma (Prisma 7).
// Reemplaza al antiguo bloque `prisma` de package.json y a la carga implícita de .env.
// Docs: https://www.prisma.io/docs/orm/reference/prisma-config-reference
//
// La CLI se ejecuta normalmente desde `backend/`, mientras que el `.env` real del
// proyecto vive en la raíz del repositorio. Por eso cargamos ambos con dotenv.

import { config as loadEnv } from "dotenv";
import { defineConfig } from "prisma/config";

loadEnv({ path: ["../.env", ".env"], quiet: true });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    // La CLI migra por DIRECT_URL (pooler en modo sesión, puerto 5432): el pooler en
    // modo transacción no admite migraciones. `prisma generate` no necesita base
    // de datos; el último fallback evita fallar en CI sin variables.
    url:
      process.env.DIRECT_URL ??
      process.env.DATABASE_URL ??
      "postgresql://user:password@localhost:5432/postgres",
    shadowDatabaseUrl: process.env.SHADOW_DATABASE_URL,
  },
});
