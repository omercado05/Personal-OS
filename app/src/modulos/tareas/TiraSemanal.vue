<script setup lang="ts">
/**
 * Tira semanal de Tareas (lunes a domingo). Tocar un día lo elige como filtro y volver a
 * tocarlo lo quita: el padre decide, la tira solo emite `elegir(fecha | null)`.
 * El punto bajo el número indica que ese día tiene tareas pendientes.
 */
import { fechaDeClave, type DiaSemana } from "../../aplicacion/tareas/semana";

const props = withDefaults(
  defineProps<{
    dias: DiaSemana[];
    seleccionada?: string | null;
    /** Pendientes por día (`YYYY-MM-DD` → cantidad). */
    conteos?: Record<string, number>;
  }>(),
  { seleccionada: null, conteos: () => ({}) },
);
const emit = defineEmits<{ elegir: [fecha: string | null] }>();

const formatoLargo = new Intl.DateTimeFormat("es", {
  weekday: "long",
  day: "numeric",
  month: "long",
});

function etiquetaAccesible(dia: DiaSemana): string {
  const base = formatoLargo.format(fechaDeClave(dia.fecha));
  const n = props.conteos[dia.fecha] ?? 0;
  const pendientes = n === 0 ? "sin pendientes" : n === 1 ? "1 pendiente" : `${n} pendientes`;
  return `${base}${dia.esHoy ? " (hoy)" : ""}, ${pendientes}`;
}

function alTocar(dia: DiaSemana): void {
  emit("elegir", props.seleccionada === dia.fecha ? null : dia.fecha);
}
</script>

<template>
  <div class="tira" role="group" aria-label="Filtrar por día de esta semana">
    <button
      v-for="dia in dias"
      :key="dia.fecha"
      type="button"
      class="tira__dia"
      :class="{ 'tira__dia--hoy': dia.esHoy, 'tira__dia--elegido': seleccionada === dia.fecha }"
      :aria-pressed="seleccionada === dia.fecha"
      :aria-label="etiquetaAccesible(dia)"
      @click="alTocar(dia)"
    >
      <span class="tira__etiqueta">{{ dia.etiqueta }}</span>
      <span class="tira__numero">{{ dia.numero }}</span>
      <span class="tira__punto" :class="{ visible: (conteos[dia.fecha] ?? 0) > 0 }" />
    </button>
  </div>
</template>

<style scoped>
.tira {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 6px;
}

.tira__dia {
  all: unset;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  min-height: 64px;
  min-width: var(--tactil-min);
  padding: 8px 0 6px;
  border: 1px solid var(--linea);
  border-radius: 14px;
  background: color-mix(in srgb, var(--panel) 70%, transparent);
  color: var(--tenue);
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition:
    background-color 0.25s,
    border-color 0.25s,
    color 0.25s;
}

.tira__dia:focus-visible {
  outline: 2px solid var(--tareas);
  outline-offset: 2px;
}

.tira__etiqueta {
  font-size: 11px;
}

.tira__numero {
  font-family: var(--fuente-titulo);
  font-size: 16px;
  font-weight: 600;
  color: var(--texto);
}

.tira__dia--hoy {
  border-color: var(--tareas);
}

.tira__dia--hoy .tira__etiqueta {
  color: var(--tareas);
}

.tira__dia--elegido {
  background: var(--tareas);
  border-color: var(--tareas);
  box-shadow: 0 0 14px color-mix(in srgb, var(--tareas) 60%, transparent);
}

.tira__dia--elegido .tira__etiqueta,
.tira__dia--elegido .tira__numero {
  color: var(--noche);
}

.tira__punto {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: transparent;
}

.tira__punto.visible {
  background: var(--tareas);
}

.tira__dia--elegido .tira__punto.visible {
  background: var(--noche);
}

@media (prefers-reduced-motion: reduce) {
  .tira__dia {
    transition: none;
  }
}
</style>
