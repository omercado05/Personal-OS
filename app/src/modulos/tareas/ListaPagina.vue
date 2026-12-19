<script setup lang="ts">
/**
 * Lista de tareas: tira semanal (filtro por día), filtro por prioridad y la línea de tiempo
 * agrupada por vencimiento en la zona del dispositivo. Deslizar un ítem muestra «Borrar».
 *
 * El shell no usa `ion-router-outlet`, así que en móvil la página se monta de nuevo en cada
 * visita y `onMounted` basta para tener los datos al día al volver de crear o editar. En
 * pantallas anchas queda montada junto al detalle y recarga cuando este avisa un cambio.
 */
import {
  IonAlert,
  IonContent,
  IonIcon,
  IonItem,
  IonItemOption,
  IonItemOptions,
  IonItemSliding,
  IonList,
  IonPage,
  IonRefresher,
  IonRefresherContent,
  IonToast,
} from "@ionic/vue";
import { add } from "ionicons/icons";
import { computed, onMounted, ref } from "vue";

import type { ParamsTareas } from "../../aplicacion/puertos";
import { agruparPorVencimiento } from "../../aplicacion/tareas/agrupar";
import { esSinConexion, mensajeDeErrorTareas } from "../../aplicacion/tareas/mensajes";
import { diasDeSemana, rangoDelDia, rangoDeSemana } from "../../aplicacion/tareas/semana";
import { usarDependencias } from "../../dependencias";
import { TASK_PRIORITIES, TASK_PRIORITY_LABELS, type TaskPriority } from "../../dominio/constantes";
import type { Tarea } from "../../dominio/modelos";
import { alVolver } from "../../ui/shell/al-volver";
import { alCambiarDatos } from "../../ui/shell/cambios-paneles";
import FilaTarea from "./FilaTarea.vue";
import TiraSemanal from "./TiraSemanal.vue";
import "./tareas.css";
import { usarAlternar } from "./usar-alternar";

/** El máximo que acepta la API; con «Cargar más» se piden las siguientes páginas. */
const TAMANO_PAGINA = 100;

const { tareas: puerto } = usarDependencias();

const tareas = ref<Tarea[]>([]);
const cargando = ref(true);
const error = ref<string | null>(null);
const sinConexion = ref(false);
const pagina = ref(1);
const totalPaginas = ref(1);
const cargandoMas = ref(false);

const dias = diasDeSemana();
const conteos = ref<Record<string, number>>({});
const diaElegido = ref<string | null>(null);
const prioridad = ref<TaskPriority | null>(null);

const aviso = ref<string | null>(null);
const aBorrar = ref<Tarea | null>(null);
/** Una `ion-list` por grupo; al cerrar la confirmación se cierran los ítems deslizados. */
const listasIon = ref<InstanceType<typeof IonList>[]>([]);

const grupos = computed(() => agruparPorVencimiento(tareas.value));
const hayFiltros = computed(() => diaElegido.value !== null || prioridad.value !== null);
const pendientes = computed(() => tareas.value.filter((t) => t.status === "PENDING").length);
const resumen = computed(() => {
  if (cargando.value && tareas.value.length === 0) return "Cargando…";
  if (pendientes.value === 0) return "Todo al día";
  return pendientes.value === 1 ? "1 pendiente" : `${pendientes.value} pendientes`;
});

function params(paginaPedida: number): ParamsTareas {
  return {
    priority: prioridad.value ?? undefined,
    ...(diaElegido.value ? rangoDelDia(diaElegido.value) : {}),
    page: paginaPedida,
    pageSize: TAMANO_PAGINA,
  };
}

/** Cada carga lleva un número; si llega tarde una respuesta vieja (filtros que cambiaron), se descarta. */
let ultimaCarga = 0;

async function cargar(): Promise<void> {
  const esta = ++ultimaCarga;
  cargando.value = true;
  error.value = null;
  try {
    const { items, meta } = await puerto.listar(params(1));
    if (esta !== ultimaCarga) return;
    tareas.value = items;
    pagina.value = meta.page;
    totalPaginas.value = meta.totalPages;
  } catch (e) {
    if (esta !== ultimaCarga) return;
    sinConexion.value = esSinConexion(e);
    error.value = mensajeDeErrorTareas(e, "cargar");
  } finally {
    if (esta === ultimaCarga) cargando.value = false;
  }
}

async function cargarMas(): Promise<void> {
  if (cargandoMas.value) return;
  const esta = ultimaCarga;
  cargandoMas.value = true;
  try {
    const { items, meta } = await puerto.listar(params(pagina.value + 1));
    if (esta !== ultimaCarga) return;
    const vistas = new Set(tareas.value.map((t) => t.id));
    tareas.value = [...tareas.value, ...items.filter((t) => !vistas.has(t.id))];
    pagina.value = meta.page;
    totalPaginas.value = meta.totalPages;
  } catch (e) {
    aviso.value = mensajeDeErrorTareas(e, "cargar");
  } finally {
    cargandoMas.value = false;
  }
}

/** Los puntos de la tira son un extra: si fallan, la tira sigue sirviendo para filtrar. */
async function cargarConteos(): Promise<void> {
  try {
    const porDia = await puerto.dias(rangoDeSemana());
    conteos.value = Object.fromEntries(porDia.map((d) => [d.date, d.count]));
  } catch {
    conteos.value = {};
  }
}

function elegirDia(fecha: string | null): void {
  diaElegido.value = fecha;
  void cargar();
}

function elegirPrioridad(p: TaskPriority | null): void {
  prioridad.value = p;
  void cargar();
}

function quitarFiltros(): void {
  diaElegido.value = null;
  prioridad.value = null;
  void cargar();
}

const { alternar, ocupadas } = usarAlternar(puerto, tareas, {
  alFallar: (mensaje) => (aviso.value = mensaje),
  alCambiar: () => void cargarConteos(),
});

async function refrescar(evento: CustomEvent): Promise<void> {
  await Promise.all([cargar(), cargarConteos()]);
  (evento.target as { complete?: () => Promise<void> } | null)?.complete?.();
}

function pedirBorrar(tarea: Tarea): void {
  aBorrar.value = tarea;
}

function cerrarDeslizados(): void {
  for (const lista of listasIon.value) {
    void (
      lista.$el as { closeSlidingItems?: () => Promise<boolean> } | undefined
    )?.closeSlidingItems?.();
  }
}

async function borrar(tarea: Tarea): Promise<void> {
  try {
    await puerto.borrar(tarea.id);
    tareas.value = tareas.value.filter((t) => t.id !== tarea.id);
    aviso.value = "Tarea borrada.";
    void cargarConteos();
  } catch (e) {
    aviso.value = mensajeDeErrorTareas(e, "borrar");
  }
}

const botonesBorrar = computed(() => [
  { text: "Cancelar", role: "cancel" },
  {
    text: "Borrar",
    role: "destructive",
    handler: () => {
      if (aBorrar.value) void borrar(aBorrar.value);
    },
  },
]);

function alCerrarConfirmacion(): void {
  aBorrar.value = null;
  cerrarDeslizados();
}

onMounted(() => {
  void cargar();
  void cargarConteos();
});

function recargar(): void {
  void cargar();
  void cargarConteos();
}
alCambiarDatos(recargar);
alVolver(recargar);
</script>

<template>
  <ion-page class="tareas-pagina">
    <ion-content class="ion-padding">
      <ion-refresher slot="fixed" @ion-refresh="refrescar">
        <ion-refresher-content />
      </ion-refresher>

      <div class="tareas-contenedor">
        <header data-entrada class="tareas-cabecera">
          <div>
            <p class="tareas-cabecera__resumen">{{ resumen }}</p>
            <h1>Tareas</h1>
          </div>
          <router-link to="/tareas/nueva" class="tareas-boton tareas-boton--primario">
            <ion-icon :icon="add" aria-hidden="true" />
            Nueva tarea
          </router-link>
        </header>

        <TiraSemanal
          data-entrada
          :dias="dias"
          :seleccionada="diaElegido"
          :conteos="conteos"
          @elegir="elegirDia"
        />

        <div data-entrada class="filtros" role="group" aria-label="Filtrar por prioridad">
          <button
            type="button"
            class="filtro"
            :aria-pressed="prioridad === null"
            @click="elegirPrioridad(null)"
          >
            Todas
          </button>
          <button
            v-for="p in [...TASK_PRIORITIES].reverse()"
            :key="p"
            type="button"
            class="filtro"
            :aria-pressed="prioridad === p"
            @click="elegirPrioridad(p)"
          >
            {{ TASK_PRIORITY_LABELS[p] }}
          </button>
        </div>

        <section data-entrada class="contenido" aria-label="Tareas">
          <template v-if="cargando && tareas.length === 0">
            <p class="solo-lectores" role="status">Cargando tareas…</p>
            <div v-for="n in 3" :key="n" class="tareas-esqueleto" aria-hidden="true" />
          </template>

          <div v-else-if="error" class="tareas-estado tareas-estado--error" role="alert">
            <p class="tareas-estado__titulo">{{ error }}</p>
            <p v-if="sinConexion">Cuando vuelvas a tener conexión, toca «Reintentar».</p>
            <p v-else>Puede ser un problema momentáneo. Toca «Reintentar» en unos segundos.</p>
            <button type="button" class="tareas-boton reintentar" @click="cargar">
              Reintentar
            </button>
          </div>

          <div v-else-if="tareas.length === 0" class="tareas-estado">
            <template v-if="hayFiltros">
              <p class="tareas-estado__titulo">No hay tareas con estos filtros.</p>
              <p>Prueba con otro día o prioridad, o quita los filtros.</p>
              <button type="button" class="tareas-boton" @click="quitarFiltros">
                Quitar filtros
              </button>
            </template>
            <template v-else>
              <p class="tareas-estado__titulo">Aún no tienes tareas.</p>
              <p>Anota lo que tengas pendiente y márcalo cuando lo termines.</p>
              <router-link to="/tareas/nueva" class="tareas-boton tareas-boton--primario">
                Crear la primera
              </router-link>
            </template>
          </div>

          <template v-else>
            <section
              v-for="grupo in grupos"
              :key="grupo.clave"
              class="tareas-tarjeta grupo"
              :style="{
                '--c':
                  grupo.clave === 'overdue'
                    ? 'var(--alerta)'
                    : grupo.clave === 'none' || grupo.clave === 'past'
                      ? 'var(--tenue)'
                      : 'var(--tareas)',
              }"
            >
              <h2 class="grupo__titulo">{{ grupo.etiqueta }}</h2>
              <ion-list ref="listasIon" lines="none" class="grupo__lista">
                <ion-item-sliding v-for="t in grupo.items" :key="t.id">
                  <ion-item class="grupo__item">
                    <FilaTarea
                      :tarea="t"
                      :ocupada="ocupadas.has(t.id)"
                      @alternar="alternar(t.id)"
                    />
                  </ion-item>
                  <ion-item-options side="end">
                    <ion-item-option color="danger" @click="pedirBorrar(t)">Borrar</ion-item-option>
                  </ion-item-options>
                </ion-item-sliding>
              </ion-list>
            </section>

            <button
              v-if="pagina < totalPaginas"
              type="button"
              class="tareas-boton mas"
              :disabled="cargandoMas"
              @click="cargarMas"
            >
              {{ cargandoMas ? "Cargando…" : "Cargar más" }}
            </button>
          </template>
        </section>
      </div>

      <ion-alert
        :is-open="aBorrar !== null"
        header="¿Borrar la tarea?"
        :message="aBorrar ? `«${aBorrar.title}» se borrará para siempre.` : ''"
        :buttons="botonesBorrar"
        @did-dismiss="alCerrarConfirmacion"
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
.filtros {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 14px 0 18px;
}

.filtro {
  all: unset;
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  min-height: var(--tactil-min);
  padding: 0 14px;
  border: 1px solid var(--linea);
  border-radius: 999px;
  color: var(--tenue);
  font-size: 13px;
  cursor: pointer;
}

.filtro[aria-pressed="true"] {
  border-color: var(--tareas);
  background: color-mix(in srgb, var(--tareas) 18%, transparent);
  color: var(--texto);
}

.filtro:focus-visible {
  outline: 2px solid var(--tareas);
  outline-offset: 2px;
}

.grupo__titulo {
  margin: 0 0 4px;
  color: var(--c);
  font-family: var(--fuente-texto);
  font-size: 13px;
  font-weight: 700;
}

.grupo__lista {
  padding: 0;
  background: transparent;
}

.grupo__item {
  --background: transparent;
  --padding-start: 0;
  --inner-padding-end: 0;
  --min-height: 56px;
}

.mas {
  width: 100%;
  margin-top: 4px;
}
</style>
