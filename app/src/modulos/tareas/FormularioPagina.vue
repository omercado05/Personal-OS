<script setup lang="ts">
/**
 * Crear (`/tareas/nueva`) o editar (`/tareas/:id/editar`) una tarea: título obligatorio,
 * descripción, prioridad, fecha y hora de vencimiento (hora local) y proyecto.
 *
 * Se usan controles nativos: el `datetime-local` abre el selector del sistema en Android y
 * en el navegador, que es lo más cómodo con el dedo.
 */
import { IonContent, IonIcon, IonPage } from "@ionic/vue";
import { chevronBack } from "ionicons/icons";
import { computed, onMounted, reactive, ref } from "vue";
import { useRoute, useRouter } from "vue-router";

import type { EntradaTarea } from "../../aplicacion/puertos";
import { inputLocalAIso, isoAInputLocal } from "../../aplicacion/tareas/fechas";
import {
  esNoEncontrada,
  esSinConexion,
  mensajeDeErrorTareas,
} from "../../aplicacion/tareas/mensajes";
import { usarDependencias } from "../../dependencias";
import { TASK_PRIORITIES, TASK_PRIORITY_LABELS, type TaskPriority } from "../../dominio/constantes";
import type { RefProyectoTarea } from "../../dominio/modelos";
import { usarAvisoCambio } from "../../ui/shell/cambios-paneles";
import { volver } from "./navegacion";
import "./tareas.css";

const MAX_TITULO = 255;
const MAX_DESCRIPCION = 10_000;

const route = useRoute();
const router = useRouter();
const { tareas, proyectos } = usarDependencias();
const avisarCambio = usarAvisoCambio();

const id = computed(() => (route.params.id ? String(route.params.id) : null));
const editando = computed(() => id.value !== null);

const valores = reactive({
  titulo: "",
  descripcion: "",
  prioridad: "MEDIUM" as TaskPriority,
  vence: "",
  proyectoId: "",
});

const cargando = ref(false);
const errorCarga = ref<string | null>(null);
const noExiste = ref(false);
const sinConexion = ref(false);

const opcionesProyecto = ref<RefProyectoTarea[]>([]);
const proyectosFallaron = ref(false);

const errorTitulo = ref<string | null>(null);
const errorGuardar = ref<string | null>(null);
const guardando = ref(false);
const campoTitulo = ref<HTMLInputElement | null>(null);

const respaldo = computed(() => (id.value ? `/tareas/${id.value}` : "/tareas"));

async function cargarProyectos(): Promise<void> {
  try {
    const { items } = await proyectos.listar({ pageSize: 100 });
    const actuales = new Map(opcionesProyecto.value.map((p) => [p.id, p]));
    for (const p of items) actuales.set(p.id, { id: p.id, name: p.name });
    opcionesProyecto.value = [...actuales.values()].sort((a, b) => a.name.localeCompare(b.name));
  } catch {
    // El proyecto es opcional: sin la lista se puede guardar igual.
    proyectosFallaron.value = true;
  }
}

async function cargarTarea(): Promise<void> {
  if (!id.value) return;
  cargando.value = true;
  errorCarga.value = null;
  try {
    const t = await tareas.obtener(id.value);
    valores.titulo = t.title;
    valores.descripcion = t.description ?? "";
    valores.prioridad = t.priority;
    valores.vence = isoAInputLocal(t.dueAt);
    valores.proyectoId = t.project?.id ?? "";
    // Que el proyecto actual aparezca aunque la lista de proyectos falle o no lo traiga.
    if (t.project && !opcionesProyecto.value.some((p) => p.id === t.project!.id)) {
      opcionesProyecto.value = [...opcionesProyecto.value, t.project];
    }
  } catch (e) {
    noExiste.value = esNoEncontrada(e);
    sinConexion.value = esSinConexion(e);
    errorCarga.value = mensajeDeErrorTareas(e, "cargar");
  } finally {
    cargando.value = false;
  }
}

function entrada(): EntradaTarea {
  return {
    title: valores.titulo.trim(),
    description: valores.descripcion.trim() || null,
    priority: valores.prioridad,
    dueAt: inputLocalAIso(valores.vence),
    projectId: valores.proyectoId || null,
  };
}

async function guardar(): Promise<void> {
  if (guardando.value) return;
  errorGuardar.value = null;
  if (!valores.titulo.trim()) {
    errorTitulo.value = "Escribe un título para la tarea.";
    campoTitulo.value?.focus();
    return;
  }
  errorTitulo.value = null;
  guardando.value = true;
  try {
    if (id.value) await tareas.actualizar(id.value, entrada());
    else await tareas.crear(entrada());
    avisarCambio();
    volver(router, respaldo.value);
  } catch (e) {
    errorGuardar.value = mensajeDeErrorTareas(e, "guardar");
  } finally {
    guardando.value = false;
  }
}

onMounted(() => {
  void cargarTarea();
  void cargarProyectos();
});
</script>

<template>
  <ion-page class="tareas-pagina">
    <ion-content class="ion-padding">
      <div class="tareas-contenedor">
        <button
          data-entrada
          type="button"
          class="tareas-boton form__volver"
          @click="volver(router, respaldo)"
        >
          <ion-icon :icon="chevronBack" aria-hidden="true" />
          {{ editando ? "Tarea" : "Tareas" }}
        </button>

        <header data-entrada class="tareas-cabecera">
          <h1>{{ editando ? "Editar tarea" : "Nueva tarea" }}</h1>
        </header>

        <template v-if="cargando">
          <p class="solo-lectores" role="status">Cargando la tarea…</p>
          <div v-for="n in 3" :key="n" class="tareas-esqueleto" aria-hidden="true" />
        </template>

        <div v-else-if="errorCarga" class="tareas-estado tareas-estado--error" role="alert">
          <p class="tareas-estado__titulo">{{ errorCarga }}</p>
          <router-link v-if="noExiste" to="/tareas" replace class="tareas-boton">
            Ver mis tareas
          </router-link>
          <template v-else>
            <p v-if="sinConexion">Cuando vuelvas a tener conexión, toca «Reintentar».</p>
            <button type="button" class="tareas-boton reintentar" @click="cargarTarea">
              Reintentar
            </button>
          </template>
        </div>

        <form v-else data-entrada class="tareas-tarjeta form" novalidate @submit.prevent="guardar">
          <div class="form__campo">
            <label for="tarea-titulo">Título</label>
            <input
              id="tarea-titulo"
              ref="campoTitulo"
              v-model="valores.titulo"
              type="text"
              name="titulo"
              autocomplete="off"
              enterkeyhint="next"
              :maxlength="MAX_TITULO"
              required
              :aria-invalid="errorTitulo ? 'true' : undefined"
              :aria-describedby="errorTitulo ? 'tarea-titulo-error' : undefined"
              placeholder="Por ejemplo: entregar el informe de redes"
            />
            <p v-if="errorTitulo" id="tarea-titulo-error" class="form__error">{{ errorTitulo }}</p>
          </div>

          <div class="form__campo">
            <label for="tarea-descripcion">Descripción <span>(opcional)</span></label>
            <textarea
              id="tarea-descripcion"
              v-model="valores.descripcion"
              name="descripcion"
              rows="4"
              :maxlength="MAX_DESCRIPCION"
            />
          </div>

          <fieldset class="form__campo form__prioridad">
            <legend>Prioridad</legend>
            <div class="form__opciones">
              <label v-for="p in TASK_PRIORITIES" :key="p" class="form__opcion">
                <input v-model="valores.prioridad" type="radio" name="prioridad" :value="p" />
                <span>{{ TASK_PRIORITY_LABELS[p] }}</span>
              </label>
            </div>
          </fieldset>

          <div class="form__campo">
            <label for="tarea-vence">Vence <span>(opcional)</span></label>
            <div class="form__fila">
              <input id="tarea-vence" v-model="valores.vence" type="datetime-local" name="vence" />
              <button
                v-if="valores.vence"
                type="button"
                class="tareas-boton"
                @click="valores.vence = ''"
              >
                Quitar fecha
              </button>
            </div>
            <p class="form__ayuda">En la hora de este dispositivo.</p>
          </div>

          <div class="form__campo">
            <label for="tarea-proyecto">Proyecto <span>(opcional)</span></label>
            <select id="tarea-proyecto" v-model="valores.proyectoId" name="proyecto">
              <option value="">Sin proyecto</option>
              <option v-for="p in opcionesProyecto" :key="p.id" :value="p.id">{{ p.name }}</option>
            </select>
            <p v-if="proyectosFallaron" class="form__ayuda">
              No se pudieron cargar tus proyectos. Puedes guardar sin proyecto y vincularlo después.
            </p>
          </div>

          <p v-if="errorGuardar" class="form__error form__error--general" role="alert">
            {{ errorGuardar }}
          </p>

          <div class="form__acciones">
            <button type="button" class="tareas-boton" @click="volver(router, respaldo)">
              Cancelar
            </button>
            <button type="submit" class="tareas-boton tareas-boton--primario" :disabled="guardando">
              {{ guardando ? "Guardando…" : editando ? "Guardar cambios" : "Crear tarea" }}
            </button>
          </div>
        </form>
      </div>
    </ion-content>
  </ion-page>
</template>

<style scoped>
.form__volver {
  margin: 4px 0 0 -8px;
  padding: 0 10px;
  border-color: transparent;
  color: var(--tenue);
}

.form {
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding: 18px 18px 18px 20px;
}

.form__campo {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

.form__campo label,
.form__campo legend {
  padding: 0;
  font-size: 13px;
  font-weight: 700;
}

.form__campo label span {
  color: var(--tenue);
  font-weight: 500;
}

.form__campo input:not([type="radio"]),
.form__campo textarea,
.form__campo select {
  box-sizing: border-box;
  width: 100%;
  min-height: var(--tactil-min);
  padding: 10px 12px;
  border: 1px solid var(--linea);
  border-radius: 12px;
  background: color-mix(in srgb, var(--noche) 70%, transparent);
  color: var(--texto);
  font: inherit;
  font-size: 15px;
}

.form__campo textarea {
  resize: vertical;
  line-height: 1.5;
}

.form__campo input:focus-visible,
.form__campo textarea:focus-visible,
.form__campo select:focus-visible {
  outline: 2px solid var(--tareas);
  outline-offset: 1px;
}

.form__campo input[aria-invalid="true"] {
  border-color: var(--alerta);
}

.form__fila {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.form__fila input {
  flex: 1 1 220px;
}

.form__opciones {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  margin-top: 6px;
}

.form__opcion {
  position: relative;
  display: flex;
}

.form__opcion input {
  position: absolute;
  opacity: 0;
  inset: 0;
  margin: 0;
  cursor: pointer;
}

.form__opcion span {
  flex: 1;
  display: grid;
  place-items: center;
  min-height: var(--tactil-min);
  border: 1px solid var(--linea);
  border-radius: 12px;
  color: var(--tenue);
  font-size: 14px;
  font-weight: 600;
}

.form__opcion input:checked + span {
  border-color: var(--tareas);
  background: color-mix(in srgb, var(--tareas) 18%, transparent);
  color: var(--texto);
}

.form__opcion input:focus-visible + span {
  outline: 2px solid var(--tareas);
  outline-offset: 2px;
}

.form__ayuda {
  margin: 0;
  color: var(--tenue);
  font-size: 12px;
}

.form__error {
  margin: 0;
  color: var(--alerta);
  font-size: 13px;
}

.form__acciones {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 10px;
}
</style>
