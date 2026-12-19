<script setup lang="ts">
/**
 * Detalle de una tarea: título, casilla, prioridad, vencimiento, proyecto vinculado y la
 * descripción con sus saltos de línea. Acciones «Editar» y «Borrar» (con confirmación).
 */
import { IonAlert, IonContent, IonIcon, IonPage, IonToast } from "@ionic/vue";
import { chevronBack, createOutline, trashOutline } from "ionicons/icons";
import { computed, onMounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";

import { estaVencida, vencimientoLargo } from "../../aplicacion/tareas/fechas";
import {
  esNoEncontrada,
  esSinConexion,
  mensajeDeErrorTareas,
} from "../../aplicacion/tareas/mensajes";
import { usarDependencias } from "../../dependencias";
import { TASK_PRIORITY_LABELS, TASK_STATUS_LABELS } from "../../dominio/constantes";
import type { Tarea } from "../../dominio/modelos";
import CasillaTarea from "../../ui/animacion/CasillaTarea.vue";
import { alVolver } from "../../ui/shell/al-volver";
import { usarAvisoCambio } from "../../ui/shell/cambios-paneles";
import { volver } from "./navegacion";
import "./tareas.css";
import { usarAlternar } from "./usar-alternar";

const route = useRoute();
const router = useRouter();
const { tareas: puerto } = usarDependencias();
const avisarCambio = usarAvisoCambio();

const id = computed(() => String(route.params.id));
/** La tarea vive en una lista de uno para reutilizar el alternar optimista de la lista. */
const contenedor = ref<Tarea[]>([]);
const tarea = computed(() => contenedor.value[0] ?? null);

const cargando = ref(true);
const error = ref<string | null>(null);
const noExiste = ref(false);
const sinConexion = ref(false);
const aviso = ref<string | null>(null);
const confirmando = ref(false);
const borrando = ref(false);

const vencida = computed(() => (tarea.value ? estaVencida(tarea.value) : false));

const { alternar, ocupadas } = usarAlternar(puerto, contenedor, {
  alFallar: (mensaje) => (aviso.value = mensaje),
  alCambiar: avisarCambio,
});

async function cargar(): Promise<void> {
  cargando.value = true;
  error.value = null;
  try {
    contenedor.value = [await puerto.obtener(id.value)];
  } catch (e) {
    noExiste.value = esNoEncontrada(e);
    sinConexion.value = esSinConexion(e);
    error.value = mensajeDeErrorTareas(e, "cargar");
  } finally {
    cargando.value = false;
  }
}

async function borrar(): Promise<void> {
  if (!tarea.value || borrando.value) return;
  borrando.value = true;
  try {
    await puerto.borrar(tarea.value.id);
    avisarCambio();
    // `replace`: «atrás» desde la lista no debe volver a un detalle que ya no existe.
    await router.replace("/tareas");
  } catch (e) {
    aviso.value = mensajeDeErrorTareas(e, "borrar");
  } finally {
    borrando.value = false;
  }
}

const botonesBorrar = [
  { text: "Cancelar", role: "cancel" },
  { text: "Borrar", role: "destructive", handler: () => void borrar() },
];

onMounted(cargar);
alVolver(() => void cargar());
</script>

<template>
  <ion-page class="tareas-pagina">
    <ion-content class="ion-padding">
      <div class="tareas-contenedor">
        <button
          data-entrada
          type="button"
          class="tareas-boton detalle__volver"
          @click="volver(router, '/tareas')"
        >
          <ion-icon :icon="chevronBack" aria-hidden="true" />
          Tareas
        </button>

        <template v-if="cargando && !tarea">
          <p class="solo-lectores" role="status">Cargando la tarea…</p>
          <div class="tareas-esqueleto" aria-hidden="true" />
          <div class="tareas-esqueleto" aria-hidden="true" />
        </template>

        <div v-else-if="error" data-entrada class="tareas-estado tareas-estado--error" role="alert">
          <p class="tareas-estado__titulo">{{ error }}</p>
          <template v-if="noExiste">
            <router-link to="/tareas" replace class="tareas-boton">Ver mis tareas</router-link>
          </template>
          <template v-else>
            <p v-if="sinConexion">Cuando vuelvas a tener conexión, toca «Reintentar».</p>
            <button type="button" class="tareas-boton reintentar" @click="cargar">
              Reintentar
            </button>
          </template>
        </div>

        <template v-else-if="tarea">
          <header data-entrada class="detalle__cabecera">
            <CasillaTarea
              :hecha="tarea.status === 'COMPLETED'"
              :etiqueta="tarea.status === 'COMPLETED' ? 'Marcar como pendiente' : 'Completar'"
              :deshabilitada="ocupadas.has(tarea.id)"
              @alternar="alternar(tarea.id)"
            />
            <h1 :class="{ hecha: tarea.status === 'COMPLETED' }">{{ tarea.title }}</h1>
          </header>

          <dl data-entrada class="tareas-tarjeta detalle__datos">
            <div>
              <dt>Estado</dt>
              <dd>{{ TASK_STATUS_LABELS[tarea.status] }}</dd>
            </div>
            <div>
              <dt>Prioridad</dt>
              <dd>{{ TASK_PRIORITY_LABELS[tarea.priority] }}</dd>
            </div>
            <div>
              <dt>Vence</dt>
              <dd v-if="tarea.dueAt">
                {{ vencimientoLargo(tarea.dueAt) }}
                <span v-if="vencida" class="detalle__vencida">vencida</span>
              </dd>
              <dd v-else class="detalle__tenue">Sin fecha</dd>
            </div>
            <div>
              <dt>Proyecto</dt>
              <dd v-if="tarea.project">
                <router-link :to="`/proyectos/${tarea.project.id}`" class="detalle__proyecto">
                  {{ tarea.project.name }}
                </router-link>
              </dd>
              <dd v-else class="detalle__tenue">Sin proyecto</dd>
            </div>
          </dl>

          <section data-entrada class="tareas-tarjeta">
            <h2 class="detalle__subtitulo">Descripción</h2>
            <p v-if="tarea.description" class="detalle__descripcion">{{ tarea.description }}</p>
            <p v-else class="detalle__tenue">Sin descripción.</p>
          </section>

          <div data-entrada class="detalle__acciones">
            <router-link :to="`/tareas/${tarea.id}/editar`" class="tareas-boton">
              <ion-icon :icon="createOutline" aria-hidden="true" />
              Editar
            </router-link>
            <button
              type="button"
              class="tareas-boton tareas-boton--peligro"
              :disabled="borrando"
              @click="confirmando = true"
            >
              <ion-icon :icon="trashOutline" aria-hidden="true" />
              {{ borrando ? "Borrando…" : "Borrar" }}
            </button>
          </div>
        </template>
      </div>

      <ion-alert
        :is-open="confirmando"
        header="¿Borrar la tarea?"
        :message="tarea ? `«${tarea.title}» se borrará para siempre.` : ''"
        :buttons="botonesBorrar"
        @did-dismiss="confirmando = false"
      />
      <ion-toast
        :is-open="aviso !== null"
        :message="aviso ?? ''"
        :duration="2600"
        position="bottom"
        @did-dismiss="aviso = null"
      />
    </ion-content>
  </ion-page>
</template>

<style scoped>
.detalle__volver {
  margin: 4px 0 8px -8px;
  padding: 0 10px;
  border-color: transparent;
  color: var(--tenue);
}

.detalle__cabecera {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin-bottom: 16px;
}

.detalle__cabecera h1 {
  margin: 4px 0 0;
  font-size: 26px;
  font-weight: 600;
  line-height: 1.2;
  overflow-wrap: anywhere;
}

.detalle__cabecera h1.hecha {
  color: var(--tenue);
  text-decoration: line-through;
}

.detalle__datos {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 12px 16px;
  margin: 0 0 14px;
}

.detalle__datos dt {
  color: var(--tenue);
  font-size: 12px;
}

.detalle__datos dd {
  margin: 2px 0 0;
  font-size: 14px;
}

.detalle__tenue {
  color: var(--tenue);
}

.detalle__vencida {
  margin-left: 6px;
  color: var(--alerta);
  font-size: 12px;
}

.detalle__proyecto {
  display: inline-flex;
  align-items: center;
  min-height: var(--tactil-min);
  color: var(--proyectos);
}

.detalle__subtitulo {
  margin: 0 0 8px;
  color: var(--c);
  font-family: var(--fuente-texto);
  font-size: 13px;
  font-weight: 700;
}

.detalle__descripcion {
  margin: 0;
  line-height: 1.55;
  overflow-wrap: anywhere;
  /* Igual que la app vieja: el texto se muestra tal cual, con sus saltos de línea. */
  white-space: pre-wrap;
}

.detalle__acciones {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
</style>
