<script setup lang="ts">
/**
 * «Tu actividad»: entradas por categoría (barras), proyectos por estado (dona) y actividad de
 * los últimos 6 meses (líneas), como el dashboard anterior pero con los colores de «Órbita».
 *
 * «Hoy» carga este componente en diferido: con él llega Chart.js, que no hace falta para
 * pintar el núcleo. Los gráficos se rehacen cuando cambian las métricas o el nivel de
 * animación (en «mínimas» se dibujan sin animar).
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";

import { prepararActividad } from "../../aplicacion/hoy/actividad";
import type { MetricasDashboard } from "../../dominio/modelos";
import { useAnimaciones } from "../animacion/preferencia";
import type { ChartConfiguration, ChartType } from "chart.js";

import { Chart, COLORES_ESTADO, colorToken, conAlfa, opcionesBase } from "./graficos";

const props = defineProps<{ metricas: MetricasDashboard }>();

const { nivel } = useAnimaciones();
const actividad = computed(() => prepararActividad(props.metricas));

const lienzoCategorias = ref<HTMLCanvasElement | null>(null);
const lienzoEstados = ref<HTMLCanvasElement | null>(null);
const lienzoMeses = ref<HTMLCanvasElement | null>(null);
/** Solo hace falta poder destruirlos; tiparlos como `Chart` choca con los genéricos. */
let graficos: { destroy(): void }[] = [];

function contar(n: number, uno: string, varios: string): string {
  return `${n} ${n === 1 ? uno : varios}`;
}

// Los canvas no se leen con lector de pantalla: cada uno lleva su resumen en texto.
const resumenCategorias = computed(
  () =>
    `Entradas por categoría. ${actividad.value.categorias
      .map((c) => `${c.etiqueta}: ${c.valor}`)
      .join(", ")}.`,
);
const resumenEstados = computed(
  () =>
    `Proyectos por estado. ${actividad.value.estados
      .map((e) => `${e.etiqueta}: ${e.valor}`)
      .join(", ")}.`,
);
const resumenMeses = computed(
  () =>
    `Actividad de los últimos meses. ${actividad.value.meses
      .map(
        (m) =>
          `${m.etiqueta}: ${contar(m.entradas, "entrada", "entradas")} y ${contar(m.proyectos, "proyecto", "proyectos")}`,
      )
      .join("; ")}.`,
);

function destruir(): void {
  graficos.forEach((g) => g.destroy());
  graficos = [];
}

function crear<T extends ChartType>(
  lienzo: HTMLCanvasElement | null,
  config: ChartConfiguration<T>,
) {
  // Sin contexto 2D (jsdom, WebView sin canvas) no se intenta: Chart.js solo avisaría por consola.
  if (!lienzo?.getContext("2d")) return;
  graficos.push(new Chart(lienzo, config));
}

function dibujar(): void {
  destruir();
  const datos = actividad.value;
  if (datos.vacia) return;

  const nivelActual = nivel.value;
  const linea = conAlfa(colorToken("--linea"), 0.6);
  const notas = colorToken("--notas");
  const proyectos = colorToken("--proyectos");
  const ejes = {
    x: { grid: { display: false }, border: { display: false } },
    y: {
      beginAtZero: true,
      ticks: { precision: 0 },
      grid: { color: linea },
      border: { display: false },
    },
  };

  if (datos.categorias.length > 0) {
    crear(lienzoCategorias.value, {
      type: "bar",
      data: {
        labels: datos.categorias.map((c) => c.etiqueta),
        datasets: [
          {
            label: "Entradas",
            data: datos.categorias.map((c) => c.valor),
            backgroundColor: conAlfa(notas, 0.75),
            hoverBackgroundColor: notas,
            borderRadius: 6,
            maxBarThickness: 22,
          },
        ],
      },
      options: {
        ...opcionesBase<"bar">(nivelActual, false),
        indexAxis: "y",
        scales: { x: ejes.y, y: ejes.x },
      },
    });
  }

  if (datos.estados.length > 0) {
    const colores = datos.estados.map((e) => colorToken(COLORES_ESTADO[e.clave] ?? "--tenue"));
    crear(lienzoEstados.value, {
      type: "doughnut",
      data: {
        labels: datos.estados.map((e) => e.etiqueta),
        datasets: [
          {
            data: datos.estados.map((e) => e.valor),
            backgroundColor: colores,
            borderColor: colorToken("--panel"),
            borderWidth: 3,
            hoverOffset: 6,
          },
        ],
      },
      options: {
        ...opcionesBase<"doughnut">(nivelActual, "bottom"),
        cutout: "68%",
      },
    });
  }

  crear(lienzoMeses.value, {
    type: "line",
    data: {
      labels: datos.meses.map((m) => m.etiqueta),
      datasets: [
        {
          label: "Entradas",
          data: datos.meses.map((m) => m.entradas),
          borderColor: notas,
          backgroundColor: notas,
          tension: 0.35,
          pointRadius: 3,
        },
        {
          label: "Proyectos",
          data: datos.meses.map((m) => m.proyectos),
          borderColor: proyectos,
          backgroundColor: proyectos,
          tension: 0.35,
          pointRadius: 3,
        },
      ],
    },
    options: {
      ...opcionesBase<"line">(nivelActual, "bottom"),
      scales: ejes,
    },
  });
}

onMounted(dibujar);
// `flush: "post"`: los canvas de un gráfico que aparece (antes sin datos) ya están en el DOM.
watch([actividad, nivel], dibujar, { flush: "post" });
onBeforeUnmount(destruir);
</script>

<template>
  <section class="actividad" aria-labelledby="hoy-actividad">
    <h2 id="hoy-actividad" class="actividad__titulo">Tu actividad</h2>

    <p v-if="actividad.vacia" class="actividad__vacia">
      Aún no hay actividad para graficar. Tus notas y proyectos aparecerán aquí.
    </p>

    <div v-else class="actividad__rejilla">
      <figure v-if="actividad.categorias.length > 0" class="actividad__grafico">
        <figcaption>Entradas por categoría</figcaption>
        <div class="actividad__lienzo actividad__lienzo--alto">
          <canvas ref="lienzoCategorias" role="img" :aria-label="resumenCategorias" />
        </div>
      </figure>

      <figure v-if="actividad.estados.length > 0" class="actividad__grafico">
        <figcaption>Proyectos por estado</figcaption>
        <div class="actividad__lienzo actividad__lienzo--alto">
          <canvas ref="lienzoEstados" role="img" :aria-label="resumenEstados" />
        </div>
      </figure>

      <figure class="actividad__grafico actividad__grafico--ancho">
        <figcaption>Últimos 6 meses</figcaption>
        <div class="actividad__lienzo">
          <canvas ref="lienzoMeses" role="img" :aria-label="resumenMeses" />
        </div>
      </figure>
    </div>
  </section>
</template>

<style scoped>
.actividad__titulo {
  margin: 8px 0 12px;
  font-size: 16px;
  font-weight: 600;
}

.actividad__vacia {
  margin: 0;
  padding: 14px 16px;
  border: 1px solid var(--linea);
  border-radius: 18px;
  color: var(--tenue);
  font-size: 14px;
}

.actividad__rejilla {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 14px;
}

.actividad__grafico {
  min-width: 0;
  margin: 0;
  padding: 14px 16px;
  border: 1px solid var(--linea);
  border-radius: 18px;
  background: linear-gradient(
    160deg,
    color-mix(in srgb, var(--texto) 5%, transparent),
    color-mix(in srgb, var(--texto) 1%, transparent)
  );
}

.actividad__grafico--ancho {
  grid-column: 1 / -1;
}

.actividad__grafico figcaption {
  margin-bottom: 8px;
  color: var(--texto);
  font-size: 13px;
  font-weight: 700;
}

/* Chart.js con `maintainAspectRatio: false` necesita un contenedor con alto propio. */
.actividad__lienzo {
  position: relative;
  height: 200px;
}

.actividad__lienzo--alto {
  height: 240px;
}
</style>
