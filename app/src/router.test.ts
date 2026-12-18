import { describe, expect, it, vi } from "vitest";
import { createMemoryHistory } from "vue-router";

import type { AuthPuerto } from "./aplicacion/puertos";
import { MODULOS } from "./modulos/registro";
import { conectarExpiracion, crearRouter } from "./router";

function authQueExpira(): AuthPuerto & { expirar(): void } {
  const oyentes = new Set<() => void>();
  return {
    expirar: () => oyentes.forEach((o) => o()),
    alExpirar: vi.fn((cb: () => void) => {
      oyentes.add(cb);
      return () => oyentes.delete(cb);
    }),
    tokenAcceso: vi.fn(async () => null),
    renovar: vi.fn(async () => false),
    iniciarSesion: vi.fn(async () => {}),
    cerrarSesion: vi.fn(async () => {}),
    usuarioActual: vi.fn(async () => null),
    enviarCodigoRecuperacion: vi.fn(async () => {}),
    verificarCodigo: vi.fn(async () => {}),
    cambiarClave: vi.fn(async () => {}),
  };
}

const esperar = () => new Promise((r) => setTimeout(r, 0));

describe("conectarExpiracion", () => {
  it("al expirar manda al login con el aviso y la ruta para volver", async () => {
    const auth = authQueExpira();
    const router = crearRouter(MODULOS, () => true, createMemoryHistory());
    await router.push("/tareas?filtro=hoy");
    conectarExpiracion(auth, router);

    auth.expirar();
    // La página de acceso se carga en diferido: se espera a que termine la navegación.
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe("/acceso"));
    expect(router.currentRoute.value.query).toEqual({
      motivo: "expirada",
      volver: "/tareas?filtro=hoy",
    });
  });

  it("en una ruta pública no navega", async () => {
    const auth = authQueExpira();
    const router = crearRouter(MODULOS, () => true, createMemoryHistory());
    await router.push("/acceso/recuperar");
    conectarExpiracion(auth, router);

    auth.expirar();
    await esperar();

    expect(router.currentRoute.value.fullPath).toBe("/acceso/recuperar");
  });

  it("devuelve cómo dejar de escuchar", async () => {
    const auth = authQueExpira();
    const router = crearRouter(MODULOS, () => true, createMemoryHistory());
    await router.push("/hoy");
    const soltar = conectarExpiracion(auth, router);
    soltar();

    auth.expirar();
    await esperar();

    expect(router.currentRoute.value.path).toBe("/hoy");
  });
});
