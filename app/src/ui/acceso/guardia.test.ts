import { describe, expect, it, vi } from "vitest";
import {
  createMemoryHistory,
  createRouter,
  type RouteLocationNormalized,
  type RouteRecordRaw,
} from "vue-router";

import type { AuthPuerto } from "../../aplicacion/puertos";
import { crearGuardiaSesion, destinoTrasAcceso, rutaAccesoExpirada } from "./guardia";
import { rutasAcceso } from "./rutas";

const Vacio = { template: "<div />" };

function authCon(email: string | null): AuthPuerto {
  return {
    tokenAcceso: vi.fn(async () => (email ? "token" : null)),
    renovar: vi.fn(async () => true),
    alExpirar: vi.fn(() => () => {}),
    iniciarSesion: vi.fn(async () => {}),
    cerrarSesion: vi.fn(async () => {}),
    usuarioActual: vi.fn(async () => (email ? { email } : null)),
    enviarCodigoRecuperacion: vi.fn(async () => {}),
    verificarCodigo: vi.fn(async () => {}),
    cambiarClave: vi.fn(async () => {}),
  };
}

function routerCon(auth: AuthPuerto) {
  // Las páginas reales no hacen falta para probar la guardia: se reemplazan por un vacío.
  const acceso: RouteRecordRaw[] = rutasAcceso.map((r) => ({
    path: r.path,
    meta: r.meta,
    component: Vacio,
  }));
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      ...acceso,
      { path: "/hoy", component: Vacio },
      { path: "/tareas", component: Vacio },
      { path: "/tareas/:id", component: Vacio },
    ],
  });
  router.beforeEach(crearGuardiaSesion(auth));
  return router;
}

describe("crearGuardiaSesion", () => {
  it("sin sesión, /tareas va a /acceso?volver=%2Ftareas", async () => {
    const guardia = crearGuardiaSesion(authCon(null));
    const router = routerCon(authCon(null));
    const destino = router.resolve("/tareas") as unknown as RouteLocationNormalized;

    const resultado = await guardia.call(undefined, destino, destino, () => {});
    expect(resultado).toBe("/acceso?volver=%2Ftareas");

    await router.push("/tareas");
    expect(router.currentRoute.value.path).toBe("/acceso");
    expect(router.currentRoute.value.query.volver).toBe("/tareas");
  });

  it("conserva la ruta completa con su query en volver", async () => {
    const router = routerCon(authCon(null));
    await router.push("/tareas/7?ver=notas");
    expect(router.currentRoute.value.query.volver).toBe("/tareas/7?ver=notas");
  });

  it("con sesión, /acceso va a /hoy", async () => {
    const router = routerCon(authCon("yo@correo.com"));
    await router.push("/acceso");
    expect(router.currentRoute.value.path).toBe("/hoy");
  });

  it("con sesión, las rutas privadas pasan", async () => {
    const router = routerCon(authCon("yo@correo.com"));
    await router.push("/tareas");
    expect(router.currentRoute.value.path).toBe("/tareas");
  });

  it("las rutas con meta.publica pasan sin sesión", async () => {
    const router = routerCon(authCon(null));
    await router.push("/acceso");
    expect(router.currentRoute.value.path).toBe("/acceso");
    await router.push("/acceso/recuperar");
    expect(router.currentRoute.value.path).toBe("/acceso/recuperar");
  });

  it("con sesión, /acceso/recuperar no redirige (el paso 3 ya tiene sesión)", async () => {
    const router = routerCon(authCon("yo@correo.com"));
    await router.push("/acceso/recuperar");
    expect(router.currentRoute.value.path).toBe("/acceso/recuperar");
  });

  it("todas las rutas de acceso son públicas", () => {
    expect(rutasAcceso.map((r) => r.path)).toEqual(["/acceso", "/acceso/recuperar"]);
    for (const ruta of rutasAcceso) expect(ruta.meta?.publica).toBe(true);
  });
});

describe("destinoTrasAcceso", () => {
  it("usa volver solo si es una ruta interna", () => {
    expect(destinoTrasAcceso("/tareas/7")).toBe("/tareas/7");
    expect(destinoTrasAcceso(undefined)).toBe("/hoy");
    expect(destinoTrasAcceso("https://malo.example")).toBe("/hoy");
    expect(destinoTrasAcceso("//malo.example")).toBe("/hoy");
    expect(destinoTrasAcceso("/acceso")).toBe("/hoy");
    expect(destinoTrasAcceso(["/tareas"])).toBe("/hoy");
  });
});

describe("rutaAccesoExpirada", () => {
  it("lleva al login con el motivo y la ruta para volver", () => {
    expect(rutaAccesoExpirada("/tareas")).toEqual({
      path: "/acceso",
      query: { motivo: "expirada", volver: "/tareas" },
    });
    expect(rutaAccesoExpirada()).toEqual({ path: "/acceso", query: { motivo: "expirada" } });
  });
});
