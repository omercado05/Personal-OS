<script setup lang="ts">
/**
 * Detalle de un proyecto: estado, descripción (respetando saltos de línea), enlaces,
 * tecnologías y sus tareas. Desde aquí se edita y se borra (con confirmación).
 *
 * El proyecto y sus tareas se cargan por separado: si fallan solo las tareas, el proyecto
 * se sigue viendo y la sección de tareas ofrece su propio «Reintentar».
 */
import { IonAlert, IonContent, IonIcon, IonPage } from "@ionic/vue";
import {
  chevronBackOutline,
  createOutline,
  logoGithub,
  openOutline,
  trashOutline,
} from "ionicons/icons";
import { computed, onMounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";

import {
  esNoEncontrado,
  esSinConexion,
  mensajeDeCarga,
  ordenarTareasDeProyecto,
  progreso,
} from "../../aplicacion/proyectos/presentacion";
import { usarDependencias } from "../../dependencias";
import { PROJECT_STATUS_LABELS, TASK_PRIORITY_LABELS } from "../../dominio/constantes";
import type { Proyecto, Tarea } from "../../dominio/modelos";
import { alVolver } from "../../ui/shell/al-volver";
import { usarAvisoCambio } from "../../ui/shell/cambios-paneles";
import AvisoProyectos from "./AvisoProyectos.vue";
import { fechaConHora, fechaCorta } from "./fechas";
import "./proyectos.css";

/** Máximo que acepta la API por página; un proyecto personal rara vez tendrá más. */
const TAREAS_POR_PAGINA = 100;

const deps = usarDependencias();
const avisarCambio = usarAvisoCambio();
const route = useRoute();
const router = useRouter();
const id = String(route.params.id ?? "");

const proyecto = ref<Proyecto | null>(null);
const cargando = ref(true);
const error = ref<string | null>(null);
const noExiste = ref(false);

const tareas = ref<Tarea[]>([]);
const totalTareas = ref(0);
const cargandoTareas = ref(true);
const errorTareas = ref<string | null>(null);

const confirmando = ref(false);
const borrando = ref(false);
const errorBorrar = ref<string | null>(null);

async function cargarProyecto(): Promise<void> {
  cargando.value = true;
  error.value = null;
  noExiste.value = false;
  try {
    proyecto.value = await deps.proyectos.obtener(id);
  } catch (e) {
    if (esNoEncontrado(e)) noExiste.value = true;
    else error.value = mensajeDeCarga(e, "el proyecto");
  } finally {
    cargando.value = false;
  }
}

async function cargarTareas(): Promise<void> {
  cargandoTareas.value = true;
  errorTareas.value = null;
  try {
    const pagina = await deps.tareas.listar({
      projectId: id,
      page: 1,
      pageSize: TAREAS_POR_PAGINA,
    });
    tareas.value = ordenarTareasDeProyecto(pagina.items);
    totalTareas.value = pagina.meta.total;
  } catch (e) {
    errorTareas.value = mensajeDeCarga(e, "las tareas de este proyecto");
  } finally {
    cargandoTareas.value = false;
  }
}

function reintentar(): void {
  void cargarProyecto();
  void cargarTareas();
}

onMounted(reintentar);
alVolver(reintentar);

const hechas = computed(() => tareas.value.filter((t) => t.status === "COMPLETED").length);
const avance = computed(() => progreso(hechas.value, tareas.value.length));
const ahora = Date.now();

function vencida(t: Tarea): boolean {
  return t.status === "PENDING" && t.dueAt !== null && Date.parse(t.dueAt) < ahora;
}

async function borrar(): Promise<void> {
  if (!proyecto.value || borrando.value) return;
  borrando.value = true;
  errorBorrar.value = null;
  try {
    await deps.proyectos.borrar(proyecto.value.id);
    avisarCambio();
    await router.replace("/proyectos");
  } catch (e) {
    errorBorrar.value = esSinConexion(e)
      ? "No hay conexión, así que el proyecto no se borró. Revisa tu internet e inténtalo de nuevo."
      : "No se pudo borrar el proyecto. Inténtalo de nuevo.";
  } finally {
    borrando.value = false;
  }
}

const botonesConfirmar = [
  { text: "Cancelar", role: "cancel" },
  { text: "Borrar", role: "destructive", handler: () => void borrar() },
];
</script>

<template>
  <ion-page>
    <ion-content>
      <div class="pry">
        <router-link data-entrada class="pry__volver" to="/proyectos">
          <ion-icon :icon="chevronBackOutline" aria-hidden="true" />
          Proyectos
        </router-link>

        <div v-if="cargando" aria-busy="true">
          <p class="pry__oculto" role="status">Cargando proyecto…</p>
          <div class="pry__hueco" aria-hidden="true" />
          <div class="pry__hueco" aria-hidden="true" />
        </div>

        <aviso-proyectos
          v-else-if="noExiste"
          titulo="Este proyecto ya no existe."
          texto="Puede que lo hayas borrado desde otro dispositivo."
        >
          <router-link class="pry__boton" to="/proyectos">Ver proyectos</router-link>
        </aviso-proyectos>

        <aviso-proyectos v-else-if="error || !proyecto" :titulo="error ?? ''" error>
          <button type="button" class="pry__boton" @click="reintentar">Reintentar</button>
        </aviso-proyectos>

        <template v-else>
          <header :class="`pry__estado--${proyecto.status}`">
            <span data-entrada class="pry__estado">{{
              PROJECT_STATUS_LABELS[proyecto.status]
            }}</span>
            <h1 data-entrada class="pry__titulo">{{ proyecto.name }}</h1>
            <p data-entrada class="pry__meta">
              Actualizado el {{ fechaCorta(proyecto.updatedAt) }} · creado el
              {{ fechaCorta(proyecto.createdAt) }}
            </p>
          </header>

          <div data-entrada class="det__acciones">
            <router-link class="pry__boton" :to="`/proyectos/${proyecto.id}/editar`">
              <ion-icon :icon="createOutline" aria-hidden="true" />
              Editar
            </router-link>
            <button
              type="button"
              class="pry__boton pry__boton--peligro"
              :disabled="borrando"
              @click="confirmando = true"
            >
              <ion-icon :icon="trashOutline" aria-hidden="true" />
              {{ borrando ? "Borrando…" : "Borrar" }}
            </button>
          </div>
          <p v-if="errorBorrar" class="det__error" role="alert">{{ errorBorrar }}</p>

          <section v-if="proyecto.description" data-entrada>
            <h2 class="pry__seccion">Descripción</h2>
            <p class="det__descripcion">{{ proyecto.description }}</p>
          </section>

          <section v-if="proyecto.url || proyecto.repositoryUrl" data-entrada>
            <h2 class="pry__seccion">Enlaces</h2>
            <ul class="det__enlaces">
              <li v-if="proyecto.url">
                <a :href="proyecto.url" target="_blank" rel="noopener noreferrer">
                  <ion-icon :icon="openOutline" aria-hidden="true" />
                  <span>
                    <small>Sitio</small>
                    {{ proyecto.url }}
                  </span>
                </a>
              </li>
              <li v-if="proyecto.repositoryUrl">
                <a :href="proyecto.repositoryUrl" target="_blank" rel="noopener noreferrer">
                  <ion-icon :icon="logoGithub" aria-hidden="true" />
                  <span>
                    <small>Repositorio</small>
                    {{ proyecto.repositoryUrl }}
                  </span>
                </a>
              </li>
            </ul>
          </section>

          <section v-if="proyecto.technologies.length" data-entrada>
            <h2 class="pry__seccion">Tecnologías</h2>
            <ul class="pry__chips pry__chips--envuelve det__tecs" aria-label="Tecnologías">
              <li v-for="t in proyecto.technologies" :key="t" class="pry__tec">{{ t }}</li>
            </ul>
          </section>

          <section data-entrada aria-labelledby="titulo-tareas">
            <h2 id="titulo-tareas" class="pry__seccion">Tareas</h2>

            <div v-if="cargandoTareas" aria-busy="true">
              <p class="pry__oculto" role="status">Cargando tareas…</p>
              <div class="pry__hueco" aria-hidden="true" />
            </div>

            <aviso-proyectos v-else-if="errorTareas" :titulo="errorTareas" error>
              <button type="button" class="pry__boton" @click="cargarTareas">Reintentar</button>
            </aviso-proyectos>

            <aviso-proyectos
              v-else-if="tareas.length === 0"
              titulo="Este proyecto no tiene tareas."
              texto="Al crear una tarea, elige este proyecto para verla aquí."
            >
              <router-link class="pry__boton pry__boton--fantasma" to="/tareas/nueva">
                Nueva tarea
              </router-link>
            </aviso-proyectos>

            <template v-else>
              <p class="det__avance">
                {{ hechas }} de {{ tareas.length }} hechas · {{ avance.porcentaje }}%
              </p>
              <div
                class="pry__barra"
                role="progressbar"
                aria-label="Avance de las tareas"
                :aria-valuenow="avance.porcentaje"
                aria-valuemin="0"
                aria-valuemax="100"
              >
                <div :style="{ transform: `scaleX(${avance.fraccion})` }" />
              </div>
              <ul class="det__tareas">
                <li v-for="t in tareas" :key="t.id">
                  <router-link
                    class="det__tarea"
                    :class="{ 'det__tarea--hecha': t.status === 'COMPLETED' }"
                    :to="`/tareas/${t.id}`"
                  >
                    <span class="det__punto" aria-hidden="true" />
                    <span class="det__tarea-texto">
                      <span class="det__tarea-titulo">{{ t.title }}</span>
                      <small>
                        {{ t.status === "COMPLETED" ? "Hecha" : "Pendiente" }} · Prioridad
                        {{ TASK_PRIORITY_LABELS[t.priority].toLowerCase() }}
                        <template v-if="t.dueAt"> · {{ fechaConHora(t.dueAt) }}</template>
                      </small>
                    </span>
                    <span v-if="vencida(t)" class="det__vencida">Vencida</span>
                  </router-link>
                </li>
              </ul>
              <p v-if="totalTareas > tareas.length" class="pry__meta">
                Se muestran {{ tareas.length }} de {{ totalTareas }} tareas.
              </p>
            </template>
          </section>
        </template>
      </div>

      <ion-alert
        :is-open="confirmando"
        header="¿Borrar este proyecto?"
        :message="`Se borrará «${proyecto?.name ?? ''}». Sus tareas se quedan, pero sin proyecto. Esta acción no se puede deshacer.`"
        :buttons="botonesConfirmar"
        @did-dismiss="confirmando = false"
      />
    </ion-content>
  </ion-page>
</template>

<style scoped>
.det__acciones {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 16px;
}

.det__error {
  margin: 10px 0 0;
  color: var(--alerta);
  font-size: 14px;
}

.det__descripcion {
  margin: 0;
  line-height: 1.6;
  white-space: pre-line;
  overflow-wrap: anywhere;
}

.det__enlaces,
.det__tareas {
  margin: 0;
  padding: 0;
  list-style: none;
}

.det__enlaces a {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: var(--tactil-min);
  padding: 6px 0;
  color: var(--texto);
  text-decoration: none;
  overflow-wrap: anywhere;
}

.det__enlaces ion-icon {
  flex: none;
  font-size: 20px;
  color: var(--proyectos);
}

.det__enlaces small {
  display: block;
  color: var(--tenue);
  font-size: 12px;
}

.det__tecs li {
  list-style: none;
}

.det__avance {
  margin: 0;
  color: var(--tenue);
  font-size: 13px;
}

.det__tareas {
  margin-top: 12px;
}

.det__tarea {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: var(--tactil-min);
  padding: 8px 0;
  border-bottom: 1px solid color-mix(in srgb, var(--linea) 60%, transparent);
  color: var(--texto);
  text-decoration: none;
}

.det__punto {
  flex: none;
  width: 10px;
  height: 10px;
  border: 1.5px solid var(--tareas);
  border-radius: 50%;
}

.det__tarea--hecha .det__punto {
  background: var(--tareas);
}

.det__tarea--hecha .det__tarea-titulo {
  color: var(--tenue);
  text-decoration: line-through;
}

.det__tarea-texto {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.det__tarea-texto small {
  color: var(--tenue);
  font-size: 12px;
}

.det__vencida {
  margin-left: auto;
  color: var(--alerta);
  font-size: 12px;
}
</style>
