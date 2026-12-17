<script setup lang="ts">
/**
 * Cifra que cuenta hasta su valor con desaceleración cúbica (0,9 s), como el porcentaje del
 * núcleo en el prototipo. En «mínimas» muestra el valor directo.
 */
import { onBeforeUnmount, onMounted, ref, watch } from "vue";

import { CURVAS, duracion, gsap } from "./gsap";
import { useAnimaciones } from "./preferencia";

const props = withDefaults(defineProps<{ valor: number; sufijo?: string; desde?: number }>(), {
  sufijo: "",
  desde: 0,
});

const { nivel } = useAnimaciones();
const mostrado = ref(nivel.value === "minimas" ? props.valor : props.desde);
// Objeto intermedio: GSAP interpola el número y Vue solo pinta el entero redondeado.
const estado = { v: mostrado.value };
let tween: gsap.core.Tween | null = null;

function contarHasta(destino: number): void {
  tween?.kill();
  const segundos = duracion("contador", nivel.value);
  if (segundos <= 0) {
    estado.v = destino;
    mostrado.value = destino;
    return;
  }
  tween = gsap.to(estado, {
    v: destino,
    duration: segundos,
    ease: CURVAS.cubica,
    onUpdate: () => {
      mostrado.value = Math.round(estado.v);
    },
  });
}

onMounted(() => contarHasta(props.valor));
watch(
  () => props.valor,
  (v) => contarHasta(v),
);
onBeforeUnmount(() => tween?.kill());
</script>

<template>
  <span class="contador">{{ mostrado }}{{ sufijo }}</span>
</template>

<style scoped>
.contador {
  font-family: var(--fuente-titulo);
  /* Cifras de ancho fijo para que el número no «baile» mientras cuenta. */
  font-variant-numeric: tabular-nums;
}
</style>
