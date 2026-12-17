import { afterEach, describe, expect, it, vi } from "vitest";

/** Importa `env.ts` desde cero con el entorno indicado (el módulo valida al cargarse). */
async function loadEnvWith(databaseUrl: string) {
  vi.resetModules();
  vi.stubEnv("DATABASE_URL", databaseUrl);
  return import("./env.js");
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("DATABASE_URL", () => {
  it("acepta una URL postgresql://", async () => {
    const url = "postgresql://u:p@db.example.com:6543/postgres";
    const { env } = await loadEnvWith(url);
    expect(env.databaseUrl).toBe(url);
  });

  it("acepta una URL postgres://", async () => {
    const url = "postgres://u:p@db.example.com:5432/postgres";
    const { env } = await loadEnvWith(url);
    expect(env.databaseUrl).toBe(url);
  });

  it("rechaza una URL mysql://", async () => {
    await expect(loadEnvWith("mysql://u:p@localhost:3306/personal_os")).rejects.toThrow(
      /postgresql/,
    );
  });
});
