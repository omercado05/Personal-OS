import type { Router } from "vue-router";

/**
 * Vuelve a `destino` sin apilar pantallas repetidas: si la anterior en el historial ya es
 * `destino` (lista → detalle → «Borrar»), retrocede; si no (se entró con un enlace directo),
 * la reemplaza. Así el «atrás» de Android no lleva a un detalle borrado ni a un formulario
 * ya guardado.
 */
export async function volverA(router: Router, destino: string): Promise<void> {
  const anterior: unknown = router.options.history.state.back;
  if (anterior === destino) {
    router.back();
    return;
  }
  await router.replace(destino);
}

export const rutaLista = "/conocimiento";
export const rutaNueva = "/conocimiento/nueva";
export const rutaDetalle = (id: string): string => `/conocimiento/${encodeURIComponent(id)}`;
export const rutaEditar = (id: string): string => `${rutaDetalle(id)}/editar`;
