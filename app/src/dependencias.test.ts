import { describe, expect, it, vi } from "vitest";

import type { AuthPuerto } from "./aplicacion/puertos";
import { crearDependencias } from "./dependencias";
import type { AlmacenClaveValor } from "./infraestructura/almacen-preferencias";

const almacen: AlmacenClaveValor = {
  getItem: vi.fn(async () => null),
  setItem: vi.fn(async () => {}),
  removeItem: vi.fn(async () => {}),
};

function authFalso(): AuthPuerto {
  return {
    tokenAcceso: vi.fn(async () => "token-1"),
    renovar: vi.fn(async () => true),
    alExpirar: vi.fn(() => () => {}),
    iniciarSesion: vi.fn(async () => {}),
    cerrarSesion: vi.fn(async () => {}),
    usuarioActual: vi.fn(async () => null),
    enviarCodigoRecuperacion: vi.fn(async () => {}),
    verificarCodigo: vi.fn(async () => {}),
    cambiarClave: vi.fn(async () => {}),
  };
}

const config = {
  apiUrl: "https://api.ejemplo/",
  supabaseUrl: "https://proyecto.supabase.co",
  supabaseClave: "sb_publishable_x",
};

describe("crearDependencias", () => {
  it("arma auth con Supabase y las APIs con el token de esa sesión", async () => {
    const auth = authFalso();
    const crearAuth = vi.fn(() => auth);
    const fetchFn = vi.fn(
      async () => new Response(JSON.stringify({ data: { id: "1" } }), { status: 200 }),
    );

    const deps = crearDependencias(config, { almacen, crearAuth, fetchFn });
    await deps.proyectos.obtener("1");

    expect(crearAuth).toHaveBeenCalledWith(
      "https://proyecto.supabase.co",
      "sb_publishable_x",
      almacen,
    );
    expect(deps.auth).toBe(auth);
    expect(deps.almacen).toBe(almacen);
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.ejemplo/api/v1/projects/1");
    expect(new Headers(init.headers).get("Authorization")).toBe("Bearer token-1");
  });

  it("falla con un mensaje claro si falta una variable", () => {
    expect(() =>
      crearDependencias({ ...config, supabaseClave: " " }, { crearAuth: authFalso }),
    ).toThrow(/VITE_SUPABASE_PUBLISHABLE_KEY/);
    expect(() =>
      crearDependencias({ ...config, apiUrl: undefined }, { crearAuth: authFalso }),
    ).toThrow(/VITE_API_URL/);
  });
});
