<script setup lang="ts">
/**
 * Tarjeta que Tareas aporta a «Hoy»: las pendientes que vencen hoy y las vencidas, para
 * marcarlas ahí mismo. Al completar una, se quedan tachadas (no desaparecen) para que se
 * vea el avance, y se emite `cambio` para que «Hoy» pueda recalcular su anillo.
 */
import { computed, onMounted, ref } from "vue";

import { esSinConexion, mensajeDeErrorTareas } from "../../aplicacion/tareas/mensajes";
import { usarDependencias } from "../../dependencias";
import type { Tarea } from "../../dominio/modelos";
import FilaTarea from "./FilaTarea.vue";
import "./tareas.css";
import { usarAlternar } from "./usar-alternar";

const emit = defineEmits<{ cambio: [tarea: Tarea] }>();

const { tareas: puerto } = usarDependencias();

const tareas = ref<Tarea[]>([]);
const cargando = ref(true);
const error = ref<string | null>(null);
const sinConexion = ref(false);
const aviso = ref<string | null>(null);

const hechas = computed(() => tareas.value.filter((t) => t.status === "COMPLETED").length);

/** Más antiguas primero: lo vencido arriba, como en la lista. */
function porVencimiento(a: Tarea, b: Tarea): number {
  return new Date(a.dueAt ?? 0).getTime() - new Date(b.dueAt ?? 0).getTime();
}

async function cargar(): Promise<void> {
  cargando.value = true;
  error.value = null;
  try {
    const [deHoy, vencidas] = await Promise.all([
      puerto.listar({ dueToday: true, pageSize: 100 }),
      puerto.listar({ overdue: true, pageSize: 100 }),
    ]);
    // Las de hoy que ya pasaron su hora vienen en las dos listas.
    const porId = new Map<string, Tarea>();
    for (const t of [...vencidas.items, ...deHoy.items]) porId.set(t.id, t);
    tareas.value = [...porId.values()].sort(porVencimiento);
  } catch (e) {
    sinConexion.value = esSinConexion(e);
    error.value = mensajeDeErrorTareas(e, "cargar");
  } finally {
    cargando.value = false;
  }
}

const { alternar, ocupadas } = usarAlternar(puerto, tareas, {
  alFallar: (mensaje) => (aviso.value = mensaje),
  alCambiar: (t) => emit("cambio", t),
});

onMounted(cargar);
</script>

<template>
  <section
    class="tareas-tarjeta tarjeta-hoy"
    style="--c: var(--tareas)"
    aria-labelledby="hoy-tareas"
  >
    <div class="tarjeta-hoy__cabecera">
      <h2 id="hoy-tareas">Tareas de hoy</h2>
      <em v-if="tareas.length > 0">{{ hechas }} de {{ tareas.length }}</em>
    </div>

    <template v-if="cargando && tareas.length === 0">
      <p class="solo-lectores" role="status">Cargando las tareas de hoy…</p>
      <div v-for="n in 2" :key="n" class="tareas-esqueleto" aria-hidden="true" />
    </template>

    <div v-else-if="error" class="tarjeta-hoy__estado" role="alert">
      <p class="tarjeta-hoy__error">{{ error }}</p>
      <p v-if="sinConexion">Cuando vuelvas a tener conexión, toca «Reintentar».</p>
      <button type="button" class="tareas-boton reintentar" @click="cargar">Reintentar</button>
    </div>

    <div v-else-if="tareas.length === 0" class="tarjeta-hoy__estado">
      <p>Sin tareas para hoy.</p>
      <router-link to="/tareas/nueva" class="tareas-boton">Nueva tarea</router-link>
    </div>

    <ul v-else class="tarjeta-hoy__lista">
      <li v-for="t in tareas" :key="t.id">
        <FilaTarea compacta :tarea="t" :ocupada="ocupadas.has(t.id)" @alternar="alternar(t.id)" />
      </li>
    </ul>

    <p v-if="aviso" class="tarjeta-hoy__aviso" role="alert">{{ aviso }}</p>

    <router-link to="/tareas" class="tarjeta-hoy__todas">Ver todas las tareas</router-link>
  </section>
</template>

<style scoped>
.tarjeta-hoy__cabecera {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 4px;
}

.tarjeta-hoy__cabecera h2 {
  margin: 0;
  color: var(--c);
  font-family: var(--fuente-texto);
  font-size: 13px;
  font-weight: 700;
}

.tarjeta-hoy__cabecera em {
  color: var(--tenue);
  font-size: 12px;
  font-style: normal;
}

.tarjeta-hoy__lista {
  margin: 0;
  padding: 0;
  list-style: none;
}

.tarjeta-hoy__estado {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  padding: 6px 0;
  color: var(--tenue);
}

.tarjeta-hoy__estado p {
  margin: 0;
}

.tarjeta-hoy__error,
.tarjeta-hoy__aviso {
  color: var(--alerta);
}

.tarjeta-hoy__aviso {
  margin: 6px 0 0;
  font-size: 13px;
}

.tarjeta-hoy__todas {
  display: inline-flex;
  align-items: center;
  min-height: var(--tactil-min);
  color: var(--tareas);
  font-size: 13px;
  font-weight: 600;
}

.tarjeta-hoy__todas:focus-visible {
  outline: 2px solid var(--tareas);
  outline-offset: 2px;
  border-radius: 6px;
}
</style>
