/**
 * Guardia de navegación: sin sesión solo se ven las rutas públicas (`meta.publica`).
 */
import type { LocationQueryValue, NavigationGuard, RouteLocationRaw } from "vue-router";

import type { AuthPuerto } from "../../aplicacion/puertos";

export const RUTA_ACCESO = "/acceso";
export const RUTA_INICIO = "/hoy";
/** Valor de `?motivo=` con el que el login muestra «Tu sesión expiró…». */
export const MOTIVO_EXPIRADA = "expirada";

declare module "vue-router" {
  interface RouteMeta {
    /** Se puede ver sin sesión (login y recuperación de clave). */
    publica?: boolean;
  }
}

export function crearGuardiaSesion(auth: AuthPuerto): NavigationGuard {
  return async (to) => {
    const usuario = await auth.usuarioActual();
    if (to.meta.publica) {
      // Solo el login rebota con sesión: en el paso 3 de la recuperación ya hay sesión
      // (la abre el código) y hay que dejar terminar el cambio de clave.
      return usuario && to.path === RUTA_ACCESO ? RUTA_INICIO : true;
    }
    if (!usuario) return `${RUTA_ACCESO}?volver=${encodeURIComponent(to.fullPath)}`;
    return true;
  };
}

/**
 * Adónde ir después de entrar. Solo se aceptan rutas internas, para que un enlace con
 * `?volver=https://…` no saque al usuario de la app.
 */
export function destinoTrasAcceso(
  volver: LocationQueryValue | LocationQueryValue[] | undefined,
): string {
  if (typeof volver !== "string") return RUTA_INICIO;
  if (!volver.startsWith("/") || volver.startsWith("//")) return RUTA_INICIO;
  if (volver === RUTA_ACCESO || volver.startsWith(`${RUTA_ACCESO}/`)) return RUTA_INICIO;
  return volver;
}

/** Ruta del login con el aviso de sesión expirada (la usa el arranque con `alExpirar`). */
export function rutaAccesoExpirada(volver?: string): RouteLocationRaw {
  const query: Record<string, string> = { motivo: MOTIVO_EXPIRADA };
  if (volver) query.volver = volver;
  return { path: RUTA_ACCESO, query };
}
