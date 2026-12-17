<script setup lang="ts">
/**
 * Fondo animado de «Órbita»: 140 estrellas con paralaje vertical (las cercanas caen más
 * rápido) sobre una rejilla en perspectiva que avanza. Solo existe en «completas»; en los
 * demás niveles no se monta nada. Se pausa cuando la app pasa a segundo plano.
 *
 * El dibujo va en el ticker de GSAP (un solo requestAnimationFrame para toda la app).
 */
import { computed, onBeforeUnmount, ref, watch } from "vue";

import { appVisible, escucharCicloApp } from "./ciclo-app";
import { gsap } from "./gsap";
import { useAnimaciones } from "./preferencia";

interface Estrella {
  x: number;
  y: number;
  /** Profundidad entre 0,2 y 1: tamaño, brillo y velocidad. */
  z: number;
}

const CANTIDAD = 140;
const PASO_REJILLA = 48;

const { nivel } = useAnimaciones();
const activo = computed(() => nivel.value === "completas");

const lienzo = ref<HTMLCanvasElement | null>(null);
const plano = ref<HTMLElement | null>(null);

let ctx: CanvasRenderingContext2D | null = null;
let estrellas: Estrella[] = [];
let escala = 1;
let corriendo = false;
let avance: gsap.core.Tween | null = null;
let soltarCiclo: () => void = () => {};

function dimensionar(): void {
  const el = lienzo.value;
  if (!el) return;
  // Se limita a 2× para no pagar un lienzo 3× en móviles de gama alta por estrellas de 2 px.
  escala = Math.min(window.devicePixelRatio || 1, 2);
  el.width = Math.round(window.innerWidth * escala);
  el.height = Math.round(window.innerHeight * escala);
  estrellas = Array.from({ length: CANTIDAD }, () => ({
    x: Math.random() * el.width,
    y: Math.random() * el.height,
    z: Math.random() * 0.8 + 0.2,
  }));
}

function dibujar(): void {
  const el = lienzo.value;
  if (!el || !ctx) return;
  ctx.clearRect(0, 0, el.width, el.height);
  for (const e of estrellas) {
    e.y += e.z * 0.25 * escala;
    if (e.y > el.height) e.y = 0;
    const lado = e.z * 2 * escala;
    ctx.fillStyle = `rgba(200, 210, 255, ${e.z * 0.8})`;
    ctx.fillRect(e.x, e.y, lado, lado);
  }
}

function reanudar(): void {
  if (corriendo || !ctx) return;
  corriendo = true;
  gsap.ticker.add(dibujar);
  avance?.resume();
}

function pausar(): void {
  if (!corriendo) return;
  corriendo = false;
  gsap.ticker.remove(dibujar);
  avance?.pause();
}

function iniciar(): void {
  const el = lienzo.value;
  if (!el) return;
  ctx = el.getContext("2d");
  if (!ctx) return; // Sin canvas 2D (p. ej. jsdom): el fondo queda estático.
  dimensionar();
  window.addEventListener("resize", dimensionar);
  if (plano.value) {
    // La rejilla avanza moviendo el plano con transform, no con background-position.
    avance = gsap.fromTo(
      plano.value,
      { y: -PASO_REJILLA },
      { y: 0, duration: 6, ease: "none", repeat: -1, paused: true },
    );
  }
  soltarCiclo = escucharCicloApp((visible) => (visible ? reanudar() : pausar()));
  if (appVisible()) reanudar();
}

function detener(): void {
  pausar();
  soltarCiclo();
  soltarCiclo = () => {};
  window.removeEventListener("resize", dimensionar);
  avance?.kill();
  avance = null;
  ctx = null;
  estrellas = [];
}

// El canvas aparece y desaparece con el nivel; arrancar y parar sigue a su ref.
watch(
  lienzo,
  (el) => {
    if (el) iniciar();
    else detener();
  },
  { flush: "post" },
);

onBeforeUnmount(detener);
</script>

<template>
  <div v-if="activo" class="fondo-estelar" aria-hidden="true">
    <canvas ref="lienzo" class="estrellas" />
    <div class="rejilla">
      <div ref="plano" class="plano" />
    </div>
  </div>
</template>

<style scoped>
.fondo-estelar {
  position: fixed;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  overflow: hidden;
}

.estrellas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.rejilla {
  position: absolute;
  left: -50%;
  right: -50%;
  bottom: -10%;
  height: 55%;
  overflow: hidden;
  opacity: 0.35;
  transform: perspective(500px) rotateX(62deg);
  mask-image: linear-gradient(to top, #000 10%, transparent 90%);
}

.plano {
  position: absolute;
  inset: -48px 0 0;
  background-image:
    linear-gradient(var(--linea) 1px, transparent 1px),
    linear-gradient(90deg, var(--linea) 1px, transparent 1px);
  background-size: 48px 48px;
  will-change: transform;
}
</style>
