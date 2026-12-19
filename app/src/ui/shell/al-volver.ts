/**
 * Recarga los datos al volver a la app tras un rato fuera: lo que se creó, cambió o borró
 * desde otro dispositivo aparece sin tener que tirar de la pantalla para refrescar.
 */
import { onBeforeUnmount, onMounted } from "vue";

import { escucharCicloApp } from "../animacion/ciclo-app";

/** Salidas más cortas (leer un código, mirar un aviso) no justifican otra petición. */
export const AUSENCIA_MINIMA_MS = 15_000;

/** Llama a `volver` con los milisegundos de ausencia. Devuelve cómo dejar de escuchar. */
export function escucharRegreso(volver: (ausencia: number) => void): () => void {
  // En Android llegan dos señales por salida (visibilidad y `pause`): cuenta la primera.
  let desde: number | null = null;
  return escucharCicloApp((activa) => {
    if (!activa) {
      desde ??= Date.now();
    } else if (desde !== null) {
      const ausencia = Date.now() - desde;
      desde = null;
      volver(ausencia);
    }
  });
}

export function alVolver(recargar: () => void): void {
  let soltar: (() => void) | undefined;
  onMounted(() => {
    soltar = escucharRegreso((ausencia) => {
      if (ausencia >= AUSENCIA_MINIMA_MS) recargar();
    });
  });
  onBeforeUnmount(() => soltar?.());
}
