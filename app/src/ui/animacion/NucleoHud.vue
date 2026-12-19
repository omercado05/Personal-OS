<script setup lang="ts">
/**
 * Núcleo HUD de «Hoy»: un anillo por módulo (del exterior al interior), un anillo de marcas
 * que gira y el porcentaje del día en el centro. Geometría del prototipo: viewBox de 250 y
 * radio `100 - 20·i`. Con más de 3 anillos se reparten entre los radios 100 y 40 y se
 * adelgazan, para que quepan los módulos que se agreguen después.
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";

import ContadorAnimado from "./ContadorAnimado.vue";
import { animarTrazo, circunferencia, duracion, gsap, offsetParaValor } from "./gsap";
import { useAnimaciones } from "./preferencia";

export interface AnilloHud {
  id: string;
  color: string;
  /** Avance entre 0 y 1. */
  valor: number;
  etiqueta: string;
}

const props = withDefaults(
  defineProps<{ anillos: AnilloHud[]; centro: number; leyendaCentro?: string }>(),
  { leyendaCentro: "de tu día" },
);

const CENTRO = 125;
const RADIO_EXTERIOR = 100;
const RADIO_INTERIOR_MIN = 40;
const PASO_BASE = 20;
const GROSOR_BASE = 12;
const RADIO_MARCAS = 112;

const { nivel } = useAnimaciones();

const geometria = computed(() => {
  const n = props.anillos.length;
  const paso = n <= 3 ? PASO_BASE : (RADIO_EXTERIOR - RADIO_INTERIOR_MIN) / (n - 1);
  // El grosor guarda la proporción 12/20 del prototipo para dejar el mismo aire entre anillos.
  const grosor = n <= 3 ? GROSOR_BASE : Math.round(paso * (GROSOR_BASE / PASO_BASE) * 10) / 10;
  return props.anillos.map((anillo, i) => {
    const radio = Math.round((RADIO_EXTERIOR - paso * i) * 100) / 100;
    return { ...anillo, radio, grosor, largo: circunferencia(radio) };
  });
});

/** 60 marcas cada 6°, con una más larga y clara cada 5 (como un reloj). */
const marcas = Array.from({ length: 60 }, (_, i) => {
  const angulo = (i * 6 * Math.PI) / 180;
  const largo = i % 5 === 0 ? 8 : 4;
  return {
    x1: CENTRO + Math.cos(angulo) * RADIO_MARCAS,
    y1: CENTRO + Math.sin(angulo) * RADIO_MARCAS,
    x2: CENTRO + Math.cos(angulo) * (RADIO_MARCAS - largo),
    y2: CENTRO + Math.sin(angulo) * (RADIO_MARCAS - largo),
    color: i % 5 === 0 ? "#5B67B0" : "#2B3678",
  };
});

const descripcion = computed(() => {
  const partes = props.anillos.map(
    (a) => `${a.etiqueta} ${Math.round(Math.min(1, Math.max(0, a.valor)) * 100)} %`,
  );
  return `Progreso del día: ${Math.round(props.centro)} %. ${partes.join(", ")}.`;
});

// --- Trazos ------------------------------------------------------------------------------

const trazos = new Map<string, SVGElement>();
let montado = false;

function registrar(id: string, el: unknown): void {
  // `Element` y no `SVGCircleElement`: jsdom no define las clases SVG concretas.
  if (el instanceof Element) trazos.set(id, el as SVGElement);
  else trazos.delete(id);
}

function dibujarAnillos(): void {
  if (!montado) return;
  const segundos = duracion("anillo", nivel.value);
  for (const anillo of geometria.value) {
    const el = trazos.get(anillo.id);
    if (!el) continue;
    animarTrazo(el, offsetParaValor(anillo.radio, anillo.valor), segundos);
  }
}

// --- Giro de las marcas (solo «completas») ----------------------------------------------

const marcasEl = ref<SVGGElement | null>(null);
const orbitaEl = ref<SVGGElement | null>(null);
let giros: gsap.core.Tween[] = [];

function detenerGiros(): void {
  giros.forEach((t) => t.kill());
  giros = [];
}

function actualizarGiros(): void {
  detenerGiros();
  if (nivel.value !== "completas") return;
  if (marcasEl.value) {
    giros.push(
      gsap.to(marcasEl.value, {
        rotation: 360,
        svgOrigin: `${CENTRO} ${CENTRO}`,
        duration: 24,
        ease: "none",
        repeat: -1,
      }),
    );
  }
  if (orbitaEl.value) {
    giros.push(
      gsap.to(orbitaEl.value, {
        rotation: -360,
        svgOrigin: `${CENTRO} ${CENTRO}`,
        duration: 40,
        ease: "none",
        repeat: -1,
      }),
    );
  }
}

onMounted(() => {
  montado = true;
  dibujarAnillos();
  actualizarGiros();
});

// Cambian valores, cantidad de anillos o el nivel: se recalcula el trazo de cada uno.
watch(
  () => geometria.value.map((a) => `${a.id}:${a.radio}:${a.valor}`).join("|"),
  () => dibujarAnillos(),
  { flush: "post" },
);
watch(nivel, () => actualizarGiros());

onBeforeUnmount(() => {
  montado = false;
  detenerGiros();
  trazos.forEach((el) => gsap.killTweensOf(el));
  trazos.clear();
});
</script>

<template>
  <div class="nucleo" role="img" :aria-label="descripcion">
    <svg viewBox="0 0 250 250" aria-hidden="true" focusable="false">
      <g ref="marcasEl">
        <line
          v-for="(m, i) in marcas"
          :key="i"
          :x1="m.x1"
          :y1="m.y1"
          :x2="m.x2"
          :y2="m.y2"
          :stroke="m.color"
          stroke-width="1.5"
        />
      </g>
      <g ref="orbitaEl">
        <circle cx="125" cy="125" r="121" fill="none" stroke="#2B3678" stroke-dasharray="2 10" />
      </g>
      <circle
        v-for="a in geometria"
        :key="`pista-${a.id}`"
        class="pista"
        cx="125"
        cy="125"
        :r="a.radio"
        :stroke-width="a.grosor"
      />
      <circle
        v-for="a in geometria"
        :key="a.id"
        :ref="(el) => registrar(a.id, el)"
        class="anillo"
        :class="{ 'anillo--vacio': a.valor <= 0 }"
        :data-id="a.id"
        cx="125"
        cy="125"
        :r="a.radio"
        :stroke-width="a.grosor"
        :stroke-dasharray="a.largo"
        :stroke-dashoffset="a.largo"
        :style="{ color: a.color, stroke: a.color }"
      />
    </svg>
    <div class="centro">
      <ContadorAnimado class="cifra" :valor="Math.round(centro)" sufijo="%" />
      <small>{{ leyendaCentro }}</small>
    </div>
  </div>
</template>

<style scoped>
.nucleo {
  position: relative;
  width: min(250px, 100%);
  aspect-ratio: 1;
  margin: 14px auto 6px;
}

.nucleo svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
}

.pista {
  fill: none;
  stroke: #1a2355;
}

.anillo {
  fill: none;
  stroke-linecap: round;
  /* El trazo empieza arriba (12 en punto) y avanza en sentido horario. */
  transform: rotate(-90deg);
  transform-origin: 125px 125px;
  filter: drop-shadow(0 0 6px currentColor);
}

/* Con 0 el extremo redondeado del trazo dejaría un punto que parece avance. */
.anillo--vacio {
  opacity: 0;
}

.centro {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  pointer-events: none;
}

.cifra {
  font-size: 38px;
  font-weight: 600;
  color: var(--texto);
}

.centro small {
  font-size: 12px;
  color: var(--tenue);
}
</style>
