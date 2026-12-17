/**
 * Punto de origen de la onda del portal (`TransicionPortal`). La onda solo sale cuando
 * llega un objeto `{ x, y }` NUEVO, así que cada toque de un módulo crea uno; las
 * navegaciones que no pasan por aquí (lista → detalle, «atrás», redirecciones) solo hacen
 * la entrada escalonada.
 */
import { shallowReadonly, shallowRef } from "vue";

import type { OrigenPortal } from "../animacion/TransicionPortal.vue";

const origen = shallowRef<OrigenPortal | null>(null);

export const origenPortal = shallowReadonly(origen);

/** Toma el centro del elemento tocado, en coordenadas de la ventana. */
export function marcarOrigen(el: Element): void {
  const caja = el.getBoundingClientRect();
  origen.value = { x: caja.left + caja.width / 2, y: caja.top + caja.height / 2 };
}
