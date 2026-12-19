<script setup lang="ts">
/**
 * Barra inferior (menos de 992 px): «Hoy», los 3 módulos fijados y «Más». El indicador
 * superior salta con rebote al destino activo y toma su color.
 *
 * Son enlaces (`router-link`), no botones: así funcionan el clic medio y el lector de
 * pantalla anuncia «enlace, página actual». Al tocar uno se marca el origen del portal.
 */
import { IonIcon } from "@ionic/vue";
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";

import { CURVAS, duracion, gsap } from "../animacion/gsap";
import { useAnimaciones } from "../animacion/preferencia";
import { DESTINO_HOY, DESTINO_MAS, type Destino } from "./destinos";
import { marcarOrigen } from "./origen-portal";

const props = defineProps<{
  /** Módulos fijados, ya resueltos (máximo 3). */
  fijados: readonly Destino[];
  /** Id del destino de la ruta actual (puede ser un módulo no fijado). */
  activo: string | null;
}>();

const { nivel } = useAnimaciones();

const destinos = computed<Destino[]>(() => [DESTINO_HOY, ...props.fijados, DESTINO_MAS]);
/** Un módulo abierto desde «Más» que no está fijado ilumina «Más». */
const idActivo = computed(() => {
  if (!props.activo) return null;
  return destinos.value.some((d) => d.id === props.activo) ? props.activo : DESTINO_MAS.id;
});
const colorActivo = computed(
  () => destinos.value.find((d) => d.id === idActivo.value)?.color ?? "transparent",
);

const barra = ref<HTMLElement | null>(null);
const indicador = ref<HTMLElement | null>(null);
let tween: gsap.core.Tween | null = null;

function moverIndicador(animar: boolean): void {
  const el = indicador.value;
  const activo = barra.value?.querySelector<HTMLElement>(`[data-destino="${idActivo.value}"]`);
  if (!el || !activo) return;
  const x = activo.offsetLeft + activo.offsetWidth / 2 - el.offsetWidth / 2;
  tween?.kill();
  const segundos = animar ? duracion("indicador", nivel.value) : 0;
  if (segundos <= 0) {
    gsap.set(el, { x });
    return;
  }
  tween = gsap.to(el, { x, duration: segundos, ease: CURVAS.rebote });
}

function alTocar(evento: MouseEvent, destino: Destino, navegar: (e?: MouseEvent) => unknown): void {
  if (destino.id !== idActivo.value && evento.currentTarget instanceof Element) {
    marcarOrigen(evento.currentTarget);
  }
  void navegar(evento);
}

const alRedimensionar = () => moverIndicador(false);

watch([idActivo, () => props.fijados], () => nextTick(() => moverIndicador(true)));
onMounted(() => {
  moverIndicador(false);
  window.addEventListener("resize", alRedimensionar);
});
onBeforeUnmount(() => {
  tween?.kill();
  window.removeEventListener("resize", alRedimensionar);
});
</script>

<template>
  <nav ref="barra" class="barra-inferior" aria-label="Navegación principal">
    <span
      ref="indicador"
      class="barra-inferior__indicador"
      :style="{ '--c': colorActivo }"
      aria-hidden="true"
    />
    <router-link v-for="d in destinos" :key="d.id" v-slot="{ href, navigate }" :to="d.ruta" custom>
      <a
        :href="href"
        class="barra-inferior__boton"
        :class="{ 'barra-inferior__boton--activo': d.id === idActivo }"
        :style="{ '--c': d.color }"
        :data-destino="d.id"
        :aria-current="d.id === idActivo ? 'page' : undefined"
        @click="alTocar($event, d, navigate)"
      >
        <ion-icon :icon="d.icono" aria-hidden="true" />
        <span>{{ d.nombre }}</span>
      </a>
    </router-link>
  </nav>
</template>

<style scoped>
.barra-inferior {
  position: relative;
  z-index: 1;
  display: flex;
  justify-content: space-around;
  padding: 6px 8px calc(8px + var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)));
  border-top: 1px solid var(--linea);
  background: rgba(7, 11, 28, 0.78);
  backdrop-filter: blur(12px);
}

.barra-inferior__indicador {
  position: absolute;
  top: -1px;
  left: 0;
  width: 40px;
  height: 2px;
  border-radius: 2px;
  background: var(--c);
  box-shadow: 0 0 12px var(--c);
  transition: background-color 0.3s;
  will-change: transform;
}

.barra-inferior__boton {
  display: flex;
  flex: 1 1 0;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-width: 44px;
  max-width: 88px;
  min-height: 52px;
  border-radius: 10px;
  color: var(--tenue);
  font-size: 11px;
  text-decoration: none;
  transition: color 0.3s;
  -webkit-tap-highlight-color: transparent;
}

.barra-inferior__boton ion-icon {
  font-size: 22px;
}

.barra-inferior__boton--activo {
  color: var(--c);
}

.barra-inferior__boton:focus-visible {
  outline: 2px solid var(--c);
  outline-offset: -2px;
}

@media (prefers-reduced-motion: reduce) {
  .barra-inferior__indicador,
  .barra-inferior__boton {
    transition: none;
  }
}
</style>
