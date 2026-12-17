<script setup lang="ts">
/**
 * Capa de chispas: 14 partículas que salen de un punto y se apagan. Se coloca dentro de un
 * contenedor con `position: relative` y se dispara con la ref: `chispas.value?.disparar(x, y, color)`,
 * con `x` e `y` relativos a ese contenedor. Solo en «completas» y «suaves».
 */
import { onBeforeUnmount, ref } from "vue";

import { CURVAS, gsap } from "./gsap";
import { useAnimaciones } from "./preferencia";

// El archivo se llama Chispas.vue por el plan; el nombre de dos palabras satisface la
// regla de ESLint de Vue sin cambiar cómo se importa.
defineOptions({ name: "CapaChispas" });

const PARTICULAS = 14;

const { nivel } = useAnimaciones();
const capa = ref<HTMLElement | null>(null);
const vivas = new Set<HTMLElement>();

function quitar(el: HTMLElement): void {
  gsap.killTweensOf(el);
  el.remove();
  vivas.delete(el);
}

function disparar(x: number, y: number, color = "var(--tareas)"): void {
  if (nivel.value === "minimas" || !capa.value) return;
  for (let i = 0; i < PARTICULAS; i++) {
    const chispa = document.createElement("span");
    chispa.className = "chispa";
    chispa.style.left = `${x}px`;
    chispa.style.top = `${y}px`;
    chispa.style.background = color;
    chispa.style.boxShadow = `0 0 10px ${color}`;
    capa.value.appendChild(chispa);
    vivas.add(chispa);

    const angulo = Math.random() * Math.PI * 2;
    const distancia = 30 + Math.random() * 40;
    gsap.fromTo(
      chispa,
      { xPercent: -50, yPercent: -50, x: 0, y: 0, scale: 1, opacity: 1 },
      {
        x: Math.cos(angulo) * distancia,
        y: Math.sin(angulo) * distancia,
        scale: 0,
        opacity: 0,
        duration: 0.6 + Math.random() * 0.3,
        ease: CURVAS.salida,
        onComplete: () => quitar(chispa),
      },
    );
  }
}

defineExpose({ disparar });

onBeforeUnmount(() => {
  [...vivas].forEach(quitar);
});
</script>

<template>
  <span ref="capa" class="capa-chispas" aria-hidden="true" />
</template>

<style scoped>
.capa-chispas {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: visible;
}

/* Las chispas se crean por código, fuera del alcance de los estilos con scope. */
.capa-chispas :deep(.chispa) {
  position: absolute;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  pointer-events: none;
  will-change: transform, opacity;
}
</style>
