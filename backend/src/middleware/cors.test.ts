import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import type { FastifyInstance } from "fastify";

const ORIGINS = [
  "https://personal-os-kappa-orpin.vercel.app",
  "capacitor://localhost",
  "https://localhost",
  "http://localhost:5173",
].join(",");

let app: FastifyInstance;

beforeAll(async () => {
  vi.resetModules();
  vi.stubEnv("CORS_ORIGIN", ORIGINS);
  const { buildApp } = await import("../app.js");
  app = buildApp();
  await app.ready();
});

afterAll(async () => {
  await app.close();
  vi.unstubAllEnvs();
});

function preflight(origin: string) {
  return app.inject({
    method: "OPTIONS",
    url: "/api/v1/health",
    headers: { origin, "access-control-request-method": "GET" },
  });
}

describe("CORS", () => {
  it.each(["capacitor://localhost", "https://localhost", "https://personal-os-kappa-orpin.vercel.app"])(
    "acepta el preflight desde %s",
    async (origin) => {
      const response = await preflight(origin);
      expect(response.statusCode).toBe(204);
      expect(response.headers["access-control-allow-origin"]).toBe(origin);
    },
  );

  it("no autoriza un origen desconocido", async () => {
    const response = await preflight("https://malicioso.example");
    expect(response.headers["access-control-allow-origin"]).toBeUndefined();
  });
});
