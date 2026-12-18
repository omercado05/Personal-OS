<script setup lang="ts">
/**
 * Envoltura de `router-view` con la transición «portal» del prototipo:
 *
 * 1. Una onda (círculo con `clip-path`) del color del módulo destino crece desde el botón
 *    tocado y cubre la vista en 0,38 s.
 * 2. Con la vista cubierta se cambia el contenido (`<Transition mode="out-in">`).
 * 3. La onda se desvanece y los hijos de la vista nueva entran escalonados (0,55 s, 0,05 s
 *    entre cada uno). Si la vista marca elementos con `data-entrada`, se escalonan esos; si
 *    no, sus hijos directos.
 *
 * Niveles: en «suaves» la entrada va sin desenfoque; en «mínimas» no hay onda y la vista
 * nueva aparece con un fundido de 0,15 s.
 *
 * La onda sale solo cuando llega un `origen` nuevo (objeto distinto al anterior): el shell
 * pasa `{ x, y }` (centro del botón, en coordenadas de la ventana) al tocar un módulo. Así
 * las navegaciones internas (lista → detalle, «atrás») solo hacen la entrada escalonada.
 */
import { onBeforeUnmount, ref } from "vue";
import type { RouteLocationNormalizedLoaded } from "vue-router";

import { CURVAS, duracion, gsap } from "./gsap";
import { useAnimaciones } from "./preferencia";

export interface OrigenPortal {
  x: number;
  y: number;
}

const props = withDefaults(
  defineProps<{
    /** Color del módulo destino (token CSS o hex). */
    color?: string;
    /** Centro del botón tocado, en coordenadas de la ventana. */
    origen?: OrigenPortal | null;
    /** Qué cambio de ruta se considera «otra vista». Por defecto, el path. */
    claveRuta?: (ruta: RouteLocationNormalizedLoaded) => string;
  }>(),
  {
    color: "var(--notas)",
    origen: null,
    claveRuta: (ruta: RouteLocationNormalizedLoaded) => ruta.path,
  },
);

const { nivel } = useAnimaciones();
const raiz = ref<HTMLElement | null>(null);
const portal = ref<HTMLElement | null>(null);

let origenUsado: OrigenPortal | null = null;
let ondaActiva = false;
const tweens = new Set<gsap.core.Animation>();

function seguir<T extends gsap.core.Animation>(t: T): T {
  // Se guardan para matarlos al desmontar; al terminar salen del conjunto.
  tweens.add(t);
  void t.then(() => tweens.delete(t));
  return t;
}

/** Círculo de recorte en coordenadas de la envoltura, a partir de un punto de la ventana. */
function circulo(radio: string): string {
  const caja = raiz.value?.getBoundingClientRect();
  const o = props.origen ?? { x: window.innerWidth / 2, y: window.innerHeight };
  const x = o.x - (caja?.left ?? 0);
  const y = o.y - (caja?.top ?? 0);
  return `circle(${radio} at ${x}px ${y}px)`;
}

function alSalir(_el: Element, hecho: () => void): void {
  const segundos = duracion("portal", nivel.value);
  const hayOrigenNuevo = props.origen !== null && props.origen !== origenUsado;
  if (segundos <= 0 || !hayOrigenNuevo || !portal.value) {
    hecho();
    return;
  }
  origenUsado = props.origen;
  ondaActiva = true;
  portal.value.style.background = props.color;
  seguir(
    gsap.fromTo(
      portal.value,
      { clipPath: circulo("0%"), opacity: 0.9, visibility: "visible" },
      {
        clipPath: circulo("150%"),
        duration: segundos,
        ease: CURVAS.portal,
        onComplete: hecho,
      },
    ),
  );
}

function objetivosEntrada(el: Element): Element[] {
  const marcados = Array.from(el.querySelectorAll("[data-entrada]"));
  return marcados.length > 0 ? marcados : Array.from(el.children);
}

function alEntrar(el: Element, hecho: () => void): void {
  const n = nivel.value;

  if (ondaActiva && portal.value) {
    ondaActiva = false;
    seguir(
      gsap.to(portal.value, {
        opacity: 0,
        duration: duracion("portalSalida", n),
        ease: "power1.out",
        onComplete: () => {
          if (portal.value) gsap.set(portal.value, { visibility: "hidden" });
        },
      }),
    );
  }

  if (n === "minimas") {
    seguir(
      gsap.fromTo(
        el,
        { opacity: 0 },
        {
          opacity: 1,
          duration: duracion("entrada", n),
          ease: "none",
          clearProps: "opacity",
          onComplete: hecho,
        },
      ),
    );
    return;
  }

  const desde: gsap.TweenVars = { opacity: 0, y: 18 };
  // El desenfoque es caro en GPU modestas: solo en «completas».
  if (n === "completas") desde.filter = "blur(6px)";
  seguir(
    gsap.fromTo(objetivosEntrada(el), desde, {
      opacity: 1,
      y: 0,
      filter: n === "completas" ? "blur(0px)" : undefined,
      duration: duracion("entrada", n),
      stagger: duracion("escalon", n),
      ease: CURVAS.salida,
      // Sin restos de transform: un ancestro transformado rompe los `position: fixed` de Ionic.
      clearProps: "opacity,transform,filter",
      onComplete: hecho,
    }),
  );
}

onBeforeUnmount(() => {
  tweens.forEach((t) => t.kill());
  tweens.clear();
});
</script>

<template>
  <div ref="raiz" class="transicion-portal">
    <router-view v-slot="{ Component, route }">
      <Transition mode="out-in" :css="false" @leave="alSalir" @enter="alEntrar">
        <component :is="Component" :key="claveRuta(route)" />
      </Transition>
    </router-view>
    <div ref="portal" class="portal" aria-hidden="true" />
  </div>
</template>

<style scoped>
.transicion-portal {
  position: relative;
  width: 100%;
  height: 100%;
}

.portal {
  position: absolute;
  inset: 0;
  z-index: 5;
  pointer-events: none;
  visibility: hidden;
  clip-path: circle(0% at 50% 100%);
  will-change: clip-path, opacity;
}
</style>
