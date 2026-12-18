/**
 * Completar o reabrir una tarea dentro de una lista, con respuesta inmediata: la casilla
 * cambia al tocarla y, si la API falla, vuelve a su estado y se avisa. Así la animación de
 * la casilla no espera a la red, pero la pantalla nunca miente sobre lo guardado.
 */
import { ref, type Ref } from "vue";

import type { TareasPuerto } from "../../aplicacion/puertos";
import { mensajeDeErrorTareas } from "../../aplicacion/tareas/mensajes";
import type { Tarea } from "../../dominio/modelos";

export interface OpcionesAlternar {
  alFallar: (mensaje: string) => void;
  /** Tras guardar: para refrescar conteos o avisar a «Hoy». */
  alCambiar?: (tarea: Tarea) => void;
}

export function usarAlternar(puerto: TareasPuerto, tareas: Ref<Tarea[]>, op: OpcionesAlternar) {
  /** Ids con un cambio en vuelo: un segundo toque no dispara otra petición. */
  const ocupadas = ref<ReadonlySet<string>>(new Set());

  function reemplazar(tarea: Tarea): void {
    tareas.value = tareas.value.map((t) => (t.id === tarea.id ? tarea : t));
  }

  function marcarOcupada(id: string, si: boolean): void {
    const siguiente = new Set(ocupadas.value);
    if (si) siguiente.add(id);
    else siguiente.delete(id);
    ocupadas.value = siguiente;
  }

  async function alternar(id: string): Promise<void> {
    const antes = tareas.value.find((t) => t.id === id);
    if (!antes || ocupadas.value.has(id)) return;
    marcarOcupada(id, true);
    reemplazar({
      ...antes,
      status: antes.status === "PENDING" ? "COMPLETED" : "PENDING",
      completedAt: antes.status === "PENDING" ? new Date().toISOString() : null,
    });
    try {
      const guardada = await puerto.alternar(id);
      reemplazar(guardada);
      op.alCambiar?.(guardada);
    } catch (error) {
      reemplazar(antes);
      op.alFallar(mensajeDeErrorTareas(error, "alternar"));
    } finally {
      marcarOcupada(id, false);
    }
  }

  return { alternar, ocupadas };
}
