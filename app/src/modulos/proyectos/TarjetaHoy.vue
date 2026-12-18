<script setup lang="ts">
/**
 * Tarjeta de Proyectos para «Hoy»: el proyecto en progreso que se tocó por última vez y una
 * barra con `anillos.proyectos.completadas / total` (las tareas de todos los proyectos en
 * progreso, igual que el anillo, para que tarjeta y anillo digan lo mismo).
 *
 * «Hoy» (T11) puede pasarle las métricas que ya tiene; si no, las pide ella misma.
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from "vue";

import { mensajeDeCarga, progreso, proyectoEnCurso } from "../../aplicacion/proyectos/presentacion";
import { usarDependencias } from "../../dependencias";
import type { AnilloConteo, MetricasDashboard, Proyecto } from "../../dominio/modelos";
import { CURVAS, duracion, gsap } from "../../ui/animacion/gsap";
import { useAnimaciones } from "../../ui/animacion/preferencia";
import "./proyectos.css";

const props = defineProps<{ metricas?: MetricasDashboard | null }>();

const deps = usarDependencias();
const { nivel } = useAnimaciones();

const proyecto = ref<Proyecto | null>(null);
const anillo = ref<AnilloConteo | null>(props.metricas?.anillos.proyectos ?? null);
const cargando = ref(true);
const error = ref<string | null>(null);
const relleno = ref<HTMLDivElement | null>(null);

const avance = computed(() =>
  anillo.value ? progreso(anillo.value.completadas, anillo.value.total) : null,
);

function pintarBarra(): void {
  if (!relleno.value || !avance.value) return;
  const el = relleno.value;
  gsap.killTweensOf(el);
  const segundos = duracion("anillo", nivel.value);
  if (segundos <= 0) gsap.set(el, { scaleX: avance.value.fraccion });
  else
    gsap.fromTo(
      el,
      { scaleX: 0 },
      { scaleX: avance.value.fraccion, duration: segundos, ease: CURVAS.salida },
    );
}

async function cargar(): Promise<void> {
  cargando.value = true;
  error.value = null;
  try {
    const [pagina, metricas] = await Promise.all([
      deps.proyectos.listar({ status: "in_progress", page: 1, pageSize: 100 }),
      props.metricas ? Promise.resolve(props.metricas) : deps.dashboard.metricas(),
    ]);
    proyecto.value = proyectoEnCurso(pagina.items);
    anillo.value = metricas.anillos.proyectos;
  } catch (e) {
    error.value = mensajeDeCarga(e, "el proyecto en curso");
  } finally {
    cargando.value = false;
  }
  await nextTick();
  pintarBarra();
}

onMounted(cargar);
onBeforeUnmount(() => {
  if (relleno.value) gsap.killTweensOf(relleno.value);
});
</script>

<template>
  <article class="pry__tarjeta thoy" aria-labelledby="thoy-titulo">
    <div class="thoy__cabecera">
      <h2 id="thoy-titulo" class="thoy__titulo">Proyecto en curso</h2>
      <em v-if="proyecto && avance">{{ avance.porcentaje }}%</em>
    </div>

    <p v-if="cargando" class="thoy__texto" role="status">Cargando…</p>

    <template v-else-if="error">
      <p class="thoy__texto" role="alert">{{ error }}</p>
      <button type="button" class="pry__boton pry__boton--fantasma" @click="cargar">
        Reintentar
      </button>
    </template>

    <template v-else-if="!proyecto">
      <p class="thoy__texto">No tienes proyectos en progreso.</p>
      <router-link class="pry__boton pry__boton--fantasma" to="/proyectos">
        Ver proyectos
      </router-link>
    </template>

    <template v-else>
      <router-link class="thoy__nombre" :to="`/proyectos/${proyecto.id}`">
        {{ proyecto.name }}
      </router-link>
      <div
        v-if="avance"
        class="pry__barra"
        role="progressbar"
        aria-label="Tareas hechas de tus proyectos en progreso"
        :aria-valuenow="avance.porcentaje"
        aria-valuemin="0"
        aria-valuemax="100"
      >
        <div ref="relleno" style="transform: scaleX(0)" />
      </div>
      <p v-if="anillo" class="thoy__texto">
        {{
          anillo.total > 0
            ? `${anillo.completadas} de ${anillo.total} tareas hechas en tus proyectos en progreso`
            : "Tus proyectos en progreso aún no tienen tareas."
        }}
      </p>
    </template>
  </article>
</template>

<style scoped>
.thoy__cabecera {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 6px;
}

.thoy__titulo {
  margin: 0;
  font-family: var(--fuente-texto);
  font-size: 13px;
  font-weight: 700;
  color: var(--proyectos);
}

.thoy__cabecera em {
  color: var(--tenue);
  font-size: 12px;
  font-style: normal;
}

.thoy__nombre {
  display: inline-flex;
  align-items: center;
  min-height: var(--tactil-min);
  color: var(--texto);
  font-size: 15px;
  font-weight: 600;
  text-decoration: none;
}

.thoy__texto {
  margin: 8px 0;
  color: var(--tenue);
  font-size: 13px;
}
</style>
