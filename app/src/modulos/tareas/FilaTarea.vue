<script setup lang="ts">
/**
 * Fila de una tarea: casilla para completarla, título que abre el detalle y una línea de
 * datos (hora, prioridad, proyecto). La usan la lista y la tarjeta de «Hoy».
 *
 * Es controlada: emite `alternar` y el padre decide el estado (y lo revierte si la API falla).
 */
import { computed } from "vue";

import { TASK_PRIORITY_LABELS } from "../../dominio/constantes";
import type { Tarea } from "../../dominio/modelos";
import { estaVencida, vencimientoCorto } from "../../aplicacion/tareas/fechas";
import CasillaTarea from "../../ui/animacion/CasillaTarea.vue";

const props = withDefaults(
  defineProps<{
    tarea: Tarea;
    /** Mientras se guarda el cambio, la casilla no acepta otro toque. */
    ocupada?: boolean;
    /** En la tarjeta de «Hoy» basta con el título y la hora. */
    compacta?: boolean;
  }>(),
  { ocupada: false, compacta: false },
);
defineEmits<{ alternar: [] }>();

const hecha = computed(() => props.tarea.status === "COMPLETED");
const vencida = computed(() => estaVencida(props.tarea));
const etiquetaCasilla = computed(
  () => `${hecha.value ? "Marcar como pendiente" : "Completar"}: ${props.tarea.title}`,
);
</script>

<template>
  <div class="fila" :class="{ hecha, compacta }" :data-tarea="tarea.id">
    <CasillaTarea
      :hecha="hecha"
      :etiqueta="etiquetaCasilla"
      :deshabilitada="ocupada"
      @alternar="$emit('alternar')"
    />
    <router-link :to="`/tareas/${tarea.id}`" class="fila__enlace">
      <span class="fila__titulo">{{ tarea.title }}</span>
      <span v-if="!compacta || tarea.dueAt" class="fila__datos">
        <span v-if="tarea.dueAt">{{ vencimientoCorto(tarea.dueAt) }}</span>
        <span v-if="!compacta" :class="`prioridad prioridad--${tarea.priority.toLowerCase()}`">
          Prioridad {{ TASK_PRIORITY_LABELS[tarea.priority].toLowerCase() }}
        </span>
        <span v-if="!compacta && tarea.project" class="fila__proyecto">{{
          tarea.project.name
        }}</span>
      </span>
    </router-link>
    <span v-if="vencida" class="fila__vencida">vencida</span>
  </div>
</template>

<style scoped>
.fila {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  min-height: 56px;
}

.fila__enlace {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 2px;
  min-height: var(--tactil-min);
  padding: 6px 0;
  color: var(--texto);
  text-decoration: none;
  border-radius: 8px;
}

.fila__enlace:focus-visible {
  outline: 2px solid var(--tareas);
  outline-offset: 2px;
}

.fila__titulo {
  overflow: hidden;
  font-size: 15px;
  text-overflow: ellipsis;
  white-space: nowrap;
  transition: color 0.3s;
}

.hecha .fila__titulo {
  color: var(--tenue);
  text-decoration: line-through;
}

.fila__datos {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 10px;
  color: var(--tenue);
  font-size: 12px;
}

.prioridad--high {
  color: var(--tareas);
}

.fila__proyecto {
  color: var(--proyectos);
}

.fila__vencida {
  flex: none;
  padding-right: 4px;
  color: var(--alerta);
  font-size: 11px;
}

.compacta {
  min-height: 48px;
}

@media (prefers-reduced-motion: reduce) {
  .fila__titulo {
    transition: none;
  }
}
</style>
