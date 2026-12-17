<script setup lang="ts">
/**
 * Casilla de completar tarea. Al marcarla, la caja se rellena con el color del módulo, la
 * marca se dibuja con un trazo y salen chispas. El estado real lo decide el padre: la casilla
 * solo emite `alternar` (patrón controlado), así un fallo de la API puede revertirla.
 *
 * El objetivo táctil es de 44 px aunque la caja visible mida 22 px.
 */
import { onBeforeUnmount, onMounted, ref, watch } from "vue";

import Chispas from "./Chispas.vue";
import { animarTrazo, duracion, gsap } from "./gsap";
import { useAnimaciones } from "./preferencia";

const props = withDefaults(
  defineProps<{ hecha: boolean; color?: string; etiqueta?: string; deshabilitada?: boolean }>(),
  { color: "var(--tareas)", etiqueta: "Completar tarea", deshabilitada: false },
);
const emit = defineEmits<{ alternar: [] }>();

/** Largo aproximado del trazo de la marca (path de 16×16); igual que en el prototipo. */
const LARGO_MARCA = 20;

const { nivel } = useAnimaciones();
const marca = ref<SVGPathElement | null>(null);
const chispas = ref<InstanceType<typeof Chispas> | null>(null);

function pintarMarca(animar: boolean): void {
  if (!marca.value) return;
  const destino = props.hecha ? 0 : LARGO_MARCA;
  animarTrazo(marca.value, destino, animar ? duracion("marca", nivel.value) : 0);
}

function alPulsar(): void {
  if (props.deshabilitada) return;
  // Las chispas salen por la intención del usuario, no por cualquier cambio de datos
  // (una recarga que trae la tarea ya hecha no debe celebrar).
  if (!props.hecha) chispas.value?.disparar(22, 22, props.color);
  emit("alternar");
}

onMounted(() => pintarMarca(false));
watch(
  () => props.hecha,
  () => pintarMarca(true),
);
onBeforeUnmount(() => {
  if (marca.value) gsap.killTweensOf(marca.value);
});
</script>

<template>
  <button
    type="button"
    class="casilla"
    role="checkbox"
    :aria-checked="hecha"
    :aria-label="etiqueta"
    :disabled="deshabilitada"
    :class="{ hecha }"
    :style="{ '--c': color }"
    @click.stop="alPulsar"
  >
    <span class="caja">
      <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
        <path
          ref="marca"
          d="M3 8.5l3.2 3L13 4.5"
          :stroke-dasharray="LARGO_MARCA"
          :stroke-dashoffset="LARGO_MARCA"
        />
      </svg>
    </span>
    <Chispas ref="chispas" />
  </button>
</template>

<style scoped>
.casilla {
  all: unset;
  position: relative;
  box-sizing: border-box;
  width: var(--tactil-min, 44px);
  height: var(--tactil-min, 44px);
  display: grid;
  place-items: center;
  flex: none;
  cursor: pointer;
  border-radius: 12px;
  -webkit-tap-highlight-color: transparent;
}

.casilla:focus-visible {
  outline: 2px solid var(--c);
  outline-offset: 2px;
}

.casilla:disabled {
  cursor: default;
  opacity: 0.5;
}

.caja {
  width: 22px;
  height: 22px;
  border-radius: 7px;
  border: 1.5px solid var(--tenue);
  display: grid;
  place-items: center;
  transition:
    background-color 0.3s,
    border-color 0.3s,
    box-shadow 0.3s;
}

.hecha .caja {
  background: var(--c);
  border-color: var(--c);
  box-shadow: 0 0 14px var(--c);
}

.caja svg {
  width: 14px;
  height: 14px;
  stroke: var(--noche);
  stroke-width: 3;
  fill: none;
  stroke-linecap: round;
  stroke-linejoin: round;
}

@media (prefers-reduced-motion: reduce) {
  .caja {
    transition: none;
  }
}
</style>
