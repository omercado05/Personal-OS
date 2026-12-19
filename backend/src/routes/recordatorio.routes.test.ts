import type { preHandlerHookHandler } from "fastify";
import { afterEach, describe, expect, it, vi } from "vitest";

import { buildApp } from "../app.js";
import { unauthorized } from "../lib/errors.js";

const auth: preHandlerHookHandler = async (request) => {
  if (request.headers.authorization !== "Bearer sesion") throw unauthorized("No autenticado");
  request.user = { id: 1n, authUserId: "u", email: null, displayName: null };
};

describe("recordatorios", () => {
  let app: ReturnType<typeof buildApp> | undefined;
  const service = {
    registrar: vi.fn(async () => {}),
    quitar: vi.fn(async () => {}),
    avisar: vi.fn(async () => ({ avisadas: 2, fallidas: 0 })),
  };

  afterEach(async () => {
    await app?.close();
    vi.clearAllMocks();
  });

  it("registra y quita el teléfono del usuario de la sesión", async () => {
    app = buildApp({ dependencies: { auth, recordatorios: service } });
    const peticion = {
      url: "/api/v1/me/dispositivos",
      headers: { authorization: "Bearer sesion" },
      payload: { token: "tel" },
    };
    expect((await app.inject({ method: "POST", ...peticion })).statusCode).toBe(204);
    expect((await app.inject({ method: "DELETE", ...peticion })).statusCode).toBe(204);
    expect(service.registrar).toHaveBeenCalledWith(1n, "tel");
    expect(service.quitar).toHaveBeenCalledWith(1n, "tel");
  });

  it("exige sesión y token", async () => {
    app = buildApp({ dependencies: { auth, recordatorios: service } });
    const url = "/api/v1/me/dispositivos";
    const sinSesion = await app.inject({ method: "POST", url, payload: { token: "tel" } });
    expect(sinSesion.statusCode).toBe(401);
    const sinToken = await app.inject({
      method: "POST",
      url,
      headers: { authorization: "Bearer sesion" },
      payload: {},
    });
    expect(sinToken.statusCode).toBe(400);
    expect(service.registrar).not.toHaveBeenCalled();
  });

  it("pasa la credencial de pg_cron al servicio", async () => {
    app = buildApp({ dependencies: { auth, recordatorios: service } });
    const respuesta = await app.inject({
      method: "POST",
      url: "/api/v1/internal/recordatorios",
      headers: { authorization: "Bearer del-cron" },
      payload: {},
    });
    expect(respuesta.json()).toEqual({ data: { avisadas: 2, fallidas: 0 } });
    expect(service.avisar).toHaveBeenCalledWith("del-cron");
  });
});
