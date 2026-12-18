import { describe, expect, it, vi } from "vitest";

import type { ProveedorSesion } from "../../aplicacion/puertos";
import { crearClienteHttp, ErrorApi } from "./cliente-http";

const BASE = "https://api.ejemplo.test";

function respuestaJson(status: number, cuerpo: unknown): Response {
  return new Response(JSON.stringify(cuerpo), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function sesionFalsa(opciones: { token?: string | null; renovar?: () => Promise<boolean> } = {}) {
  let token = opciones.token === undefined ? "token-1" : opciones.token;
  const sesion: ProveedorSesion & { fijarToken(t: string): void } = {
    tokenAcceso: vi.fn(async () => token),
    renovar: vi.fn(opciones.renovar ?? (async () => true)),
    alExpirar: vi.fn(() => () => {}),
    fijarToken(t) {
      token = t;
    },
  };
  return sesion;
}

function cabeceras(llamada: unknown[] | undefined): Headers {
  const init = llamada?.[1] as RequestInit | undefined;
  return new Headers(init?.headers);
}

describe("crearClienteHttp", () => {
  it("añade el Bearer y desempaqueta data/meta", async () => {
    const meta = { page: 1, pageSize: 20, total: 1, totalPages: 1 };
    const fetchFn = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(respuestaJson(200, { data: [{ id: "1" }], meta }))
      .mockResolvedValueOnce(respuestaJson(200, { data: { id: "7" } }));
    const http = crearClienteHttp(`${BASE}/`, sesionFalsa(), fetchFn);

    const lista = await http<{ items: unknown[]; meta: unknown }>("/api/v1/tasks");
    const item = await http<{ id: string }>("/api/v1/tasks/7");

    expect(fetchFn.mock.calls[0]?.[0]).toBe(`${BASE}/api/v1/tasks`);
    const h = cabeceras(fetchFn.mock.calls[0]);
    expect(h.get("Authorization")).toBe("Bearer token-1");
    // Sin body no se manda Content-Type (evita un preflight CORS innecesario en los GET).
    expect(h.has("Content-Type")).toBe(false);
    expect(lista).toEqual({ items: [{ id: "1" }], meta });
    expect(item).toEqual({ id: "7" });
  });

  it("manda Content-Type JSON solo si hay body y omite Authorization sin token", async () => {
    const fetchFn = vi.fn<typeof fetch>().mockResolvedValue(respuestaJson(201, { data: {} }));
    const http = crearClienteHttp(BASE, sesionFalsa({ token: null }), fetchFn);

    await http("/api/v1/knowledge", { method: "POST", body: "{}" });

    const h = cabeceras(fetchFn.mock.calls[0]);
    expect(h.get("Content-Type")).toBe("application/json");
    expect(h.has("Authorization")).toBe(false);
  });

  it("ante 401 renueva una vez y reintenta con el token nuevo", async () => {
    const sesion = sesionFalsa({
      renovar: async () => {
        sesion.fijarToken("token-2");
        return true;
      },
    });
    const fetchFn = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        respuestaJson(401, { error: { code: "UNAUTHORIZED", message: "Token vencido" } }),
      )
      .mockResolvedValueOnce(respuestaJson(200, { data: { ok: true } }));
    const http = crearClienteHttp(BASE, sesion, fetchFn);

    const resultado = await http<{ ok: boolean }>("/api/v1/me");

    expect(resultado).toEqual({ ok: true });
    expect(sesion.renovar).toHaveBeenCalledTimes(1);
    expect(fetchFn).toHaveBeenCalledTimes(2);
    expect(cabeceras(fetchFn.mock.calls[1]).get("Authorization")).toBe("Bearer token-2");
  });

  it("si la renovación falla lanza ErrorApi SESION_EXPIRADA sin reintentar dos veces", async () => {
    const sesion = sesionFalsa({ renovar: async () => false });
    const fetchFn = vi
      .fn<typeof fetch>()
      .mockResolvedValue(respuestaJson(401, { error: { code: "UNAUTHORIZED", message: "x" } }));
    const http = crearClienteHttp(BASE, sesion, fetchFn);

    const error = await http("/api/v1/me").catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ErrorApi);
    expect(error).toMatchObject({ status: 401, code: "SESION_EXPIRADA" });
    expect(sesion.renovar).toHaveBeenCalledTimes(1);
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it("si tras renovar vuelve a dar 401 lanza SESION_EXPIRADA sin un tercer intento", async () => {
    const sesion = sesionFalsa();
    const fetchFn = vi
      .fn<typeof fetch>()
      .mockImplementation(async () =>
        respuestaJson(401, { error: { code: "UNAUTHORIZED", message: "x" } }),
      );
    const http = crearClienteHttp(BASE, sesion, fetchFn);

    await expect(http("/api/v1/me")).rejects.toMatchObject({
      status: 401,
      code: "SESION_EXPIRADA",
    });
    expect(sesion.renovar).toHaveBeenCalledTimes(1);
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it("traduce el envelope de error { error: { code, message } } a ErrorApi", async () => {
    const fetchFn = vi.fn<typeof fetch>().mockResolvedValue(
      respuestaJson(404, {
        error: { code: "NOT_FOUND", message: "Tarea no encontrada" },
      }),
    );
    const http = crearClienteHttp(BASE, sesionFalsa(), fetchFn);

    const error = await http("/api/v1/tasks/99").catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ErrorApi);
    expect(error).toMatchObject({
      status: 404,
      code: "NOT_FOUND",
      message: "Tarea no encontrada",
    });
  });

  it("un error sin cuerpo JSON se traduce a HTTP_ERROR", async () => {
    const fetchFn = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response("Bad Gateway", { status: 502 }));
    const http = crearClienteHttp(BASE, sesionFalsa(), fetchFn);

    await expect(http("/api/v1/tasks")).rejects.toMatchObject({
      status: 502,
      code: "HTTP_ERROR",
    });
  });

  it("204 devuelve null", async () => {
    const fetchFn = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 204 }));
    const http = crearClienteHttp(BASE, sesionFalsa(), fetchFn);

    await expect(http("/api/v1/tasks/1", { method: "DELETE" })).resolves.toBeNull();
  });

  it("un fallo de red se traduce a ErrorApi SIN_CONEXION", async () => {
    const fetchFn = vi.fn<typeof fetch>().mockRejectedValue(new TypeError("Failed to fetch"));
    const http = crearClienteHttp(BASE, sesionFalsa(), fetchFn);

    await expect(http("/api/v1/tasks")).rejects.toMatchObject({
      status: 0,
      code: "SIN_CONEXION",
    });
  });

  it("deja pasar la cancelación (AbortError) sin envolverla", async () => {
    const abortado = new DOMException("Abortado", "AbortError");
    const fetchFn = vi.fn<typeof fetch>().mockRejectedValue(abortado);
    const http = crearClienteHttp(BASE, sesionFalsa(), fetchFn);

    await expect(http("/api/v1/tasks")).rejects.toBe(abortado);
  });
});
