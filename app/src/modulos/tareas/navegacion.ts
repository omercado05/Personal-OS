import type { Router } from "vue-router";

/**
 * Vuelve a la pantalla anterior si la hay dentro de la app; si se entró directo (enlace o
 * recarga), reemplaza por `respaldo` para no dejar al usuario sin salida ni apilar pantallas.
 */
export function volver(router: Router, respaldo: string): void {
  if (router.options.history.state.back) router.back();
  else void router.replace(respaldo);
}
