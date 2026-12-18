/**
 * Router de la app: las rutas fijas (hoy, más, acceso) más las que declara cada módulo.
 *
 * Se usa el `createRouter` de `@ionic/vue-router` aunque la vista no sea `ion-router-outlet`
 * (el shell la envuelve en `TransicionPortal`, que necesita un `router-view` normal): así
 * siguen existiendo `useIonRouter` e `ion-back-button`. El botón «atrás» físico de Android
 * no lo maneja Ionic (`hardwareBackButton: false` en main.ts) sino `ui/shell/boton-atras.ts`,
 * para que una sola pulsación no cierre un diálogo y navegue a la vez.
 */
import { createRouter, createWebHistory } from "@ionic/vue-router";
import type { NavigationGuard, Router, RouteRecordRaw, RouterHistory } from "vue-router";

import type { AuthPuerto } from "./aplicacion/puertos";
import { validarRegistro } from "./modulos/registro";
import type { ModuloApp } from "./modulos/tipos";
import { rutaAccesoExpirada, RUTA_INICIO } from "./ui/acceso/guardia";
import { rutasAcceso } from "./ui/acceso/rutas";
import { RUTAS_EXTRA } from "./ui/rutas-extra";
import { enDosPaneles } from "./ui/shell/dos-paneles";

export function crearRutas(modulos: readonly ModuloApp[]): RouteRecordRaw[] {
  return [
    { path: "/", redirect: RUTA_INICIO },
    { path: "/hoy", name: "hoy", component: () => import("./ui/hoy/HoyPagina.vue") },
    { path: "/mas", name: "mas", component: () => import("./ui/mas/MasPagina.vue") },
    ...rutasAcceso,
    ...modulos.flatMap((m) => (m.dosPaneles ? enDosPaneles(m) : m.rutas)),
    ...RUTAS_EXTRA,
    // Un enlace viejo o mal escrito no deja una pantalla vacía.
    { path: "/:pathMatch(.*)*", redirect: RUTA_INICIO },
  ];
}

export function crearRouter(
  modulos: readonly ModuloApp[],
  guardia: NavigationGuard,
  historial: RouterHistory = createWebHistory(import.meta.env.BASE_URL),
): Router {
  validarRegistro(modulos);
  const router = createRouter({ history: historial, routes: crearRutas(modulos) });
  router.beforeEach(guardia);
  return router;
}

/**
 * Cuando la sesión expira sin remedio (foco de revisión 1), manda al login con el aviso
 * «Tu sesión expiró…» y la ruta actual en `volver`, para retomar donde estaba.
 * Devuelve la función para dejar de escuchar.
 */
export function conectarExpiracion(auth: AuthPuerto, router: Router): () => void {
  return auth.alExpirar(() => {
    const actual = router.currentRoute.value;
    // En el login o la recuperación no hay a dónde volver ni pantalla que se quede vacía.
    if (actual.meta.publica) return;
    void router.replace(rutaAccesoExpirada(actual.fullPath));
  });
}
