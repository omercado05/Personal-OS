<script setup lang="ts">
/**
 * «Hoy»: la pantalla de inicio. Núcleo HUD con un anillo por módulo y el porcentaje del día,
 * la leyenda, las tarjetas que aporta cada módulo (en el orden del registro) y «Tu actividad».
 *
 * Todo sale del registro de módulos: un módulo nuevo con `anillo` y `tarjetaHoy` aparece aquí
 * sin tocar esta página. Las métricas se piden una vez y se reparten: los anillos las leen del
 * contexto y la tarjeta de Proyectos las recibe por prop para no pedirlas de nuevo.
 */
import {
  IonContent,
  IonIcon,
  IonPage,
  IonRefresher,
  IonRefresherContent,
  type RefresherCustomEvent,
} from "@ionic/vue";
import { personCircleOutline, searchOutline } from "ionicons/icons";
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, reactive, ref } from "vue";

import {
  armarAnillos,
  fechaDeHoy,
  mensajeDeErrorHoy,
  promedioCentro,
  type AnilloHoy,
} from "../../aplicacion/hoy/armar-hoy";
import { esSinConexion } from "../../aplicacion/tareas/mensajes";
import { usarDependencias } from "../../dependencias";
import type { MetricasDashboard } from "../../dominio/modelos";
import { MODULOS } from "../../modulos/registro";
import NucleoHud from "../animacion/NucleoHud.vue";
import { alVolver } from "../shell/al-volver";

// Diferido: trae Chart.js, que no hace falta para pintar el núcleo.
const TuActividad = defineAsyncComponent(() => import("./TuActividad.vue"));

/**
 * Tarjetas que aceptan la prop `metricas`. Se pasa solo a estas: a las demás llegaría como
 * atributo HTML («[object Object]») porque no la declaran.
 */
const TARJETAS_CON_METRICAS: ReadonlySet<string> = new Set(["proyectos"]);

const deps = usarDependencias();

const fecha = fechaDeHoy();
const nombres = new Map(MODULOS.map((m) => [m.id, m.nombre]));
const conTarjeta = MODULOS.filter((m) => m.tarjetaHoy);

/** Mientras cargan, los anillos se dibujan vacíos: el núcleo no salta al llegar los datos. */
const anillos = ref<AnilloHoy[]>(
  MODULOS.filter((m) => m.anillo).map((m) => ({
    id: m.id,
    color: m.color,
    valor: 0,
    etiqueta: m.nombre,
  })),
);
const metricas = ref<MetricasDashboard | null>(null);
const estado = ref<"cargando" | "listo" | "error">("cargando");
const error = ref<string | null>(null);
const sinConexion = ref(false);
/** Falló una recarga pero hay datos anteriores: se avisa sin vaciar la pantalla. */
const aviso = ref<string | null>(null);
/** Sube para volver a montar una tarjeta (y que recargue) tras un refresco. */
const versiones = reactive<Record<string, number>>({});

const centro = computed(() => promedioCentro(anillos.value));
const cargando = computed(() => estado.value === "cargando");

let pedido = 0;
let activa = true;

function remontar(ids: Iterable<string>): void {
  for (const id of ids) versiones[id] = (versiones[id] ?? 0) + 1;
}

async function cargarMetricas(): Promise<void> {
  // Solo cuenta la última petición: un refresco rápido no deja que gane una respuesta vieja.
  const mio = ++pedido;
  if (!metricas.value) estado.value = "cargando";
  try {
    const nuevas = await deps.dashboard.metricas();
    const nuevos = await armarAnillos(MODULOS, { metricas: nuevas, deps });
    if (!activa || mio !== pedido) return;
    metricas.value = nuevas;
    anillos.value = nuevos;
    estado.value = "listo";
    error.value = null;
    aviso.value = null;
    // Las tarjetas que reciben las métricas las leen al montarse: se remontan con las nuevas.
    remontar(conTarjeta.filter((m) => TARJETAS_CON_METRICAS.has(m.id)).map((m) => m.id));
  } catch (e) {
    if (!activa || mio !== pedido) return;
    sinConexion.value = esSinConexion(e);
    if (metricas.value) {
      aviso.value = mensajeDeErrorHoy(e);
    } else {
      error.value = mensajeDeErrorHoy(e);
      estado.value = "error";
    }
  }
}

/** Pull-to-refresh: recarga las métricas y vuelve a montar todas las tarjetas. */
async function recargarTodo(): Promise<void> {
  remontar(conTarjeta.filter((m) => !TARJETAS_CON_METRICAS.has(m.id)).map((m) => m.id));
  await cargarMetricas();
}

async function refrescar(evento: RefresherCustomEvent): Promise<void> {
  await recargarTodo();
  await evento.target.complete();
}

/**
 * Una tarjeta avisó un cambio (p. ej. se completó una tarea): se piden las métricas otra vez
 * para que el anillo avance. La tarjeta que avisó no se remonta, así conserva su estado (la
 * tarea queda tachada y las chispas terminan su recorrido).
 */
function alCambiar(): void {
  void cargarMetricas();
}

function propsTarjeta(id: string): Record<string, unknown> {
  return TARJETAS_CON_METRICAS.has(id) ? { metricas: metricas.value } : {};
}

onMounted(() => void cargarMetricas());
alVolver(() => void recargarTodo());
onBeforeUnmount(() => {
  activa = false;
});
</script>

<template>
  <ion-page class="hoy">
    <ion-content class="ion-padding">
      <ion-refresher slot="fixed" @ion-refresh="refrescar">
        <ion-refresher-content />
      </ion-refresher>

      <div class="hoy__contenedor">
        <header data-entrada class="hoy__cabecera">
          <div>
            <p class="hoy__fecha">{{ fecha }}</p>
            <h1 class="hoy__titulo">Hoy</h1>
          </div>
          <nav class="hoy__accesos" aria-label="Accesos rápidos">
            <router-link :to="{ name: 'buscar' }" class="hoy__acceso" aria-label="Buscar">
              <ion-icon :icon="searchOutline" aria-hidden="true" />
            </router-link>
            <router-link :to="{ name: 'cuenta' }" class="hoy__acceso" aria-label="Cuenta">
              <ion-icon :icon="personCircleOutline" aria-hidden="true" />
            </router-link>
          </nav>
        </header>

        <div class="hoy__cuerpo">
          <section class="hoy__nucleo" aria-label="Progreso del día" :aria-busy="cargando">
            <div data-entrada>
              <NucleoHud :anillos="anillos" :centro="centro" leyenda-centro="de tu día" />
            </div>

            <p v-if="cargando" class="solo-lectores" role="status">Cargando tu día…</p>

            <ul data-entrada class="hoy__leyenda">
              <li v-for="a in anillos" :key="a.id">
                <i :style="{ background: a.color, color: a.color }" aria-hidden="true" />
                <span>{{ nombres.get(a.id) ?? a.id }}</span>
                <small v-if="estado === 'listo'">{{ a.etiqueta }}</small>
              </li>
            </ul>

            <div v-if="estado === 'error'" class="hoy__estado" role="alert">
              <p class="hoy__error">{{ error }}</p>
              <p v-if="sinConexion" class="hoy__pista">
                Tus anillos se actualizarán cuando vuelva la conexión.
              </p>
              <button type="button" class="hoy__boton" @click="cargarMetricas">Reintentar</button>
            </div>

            <p v-else-if="aviso" class="hoy__aviso" role="status">{{ aviso }}</p>
          </section>

          <div class="hoy__tarjetas">
            <div v-for="m in conTarjeta" :key="m.id" data-entrada class="hoy__tarjeta">
              <!-- La tarjeta que recibe las métricas espera a tenerlas (o a que fallen) para
                   no pedirlas por su cuenta mientras «Hoy» ya las está pidiendo. -->
              <div
                v-if="TARJETAS_CON_METRICAS.has(m.id) && cargando"
                class="hoy__hueso"
                aria-hidden="true"
              />
              <component
                :is="m.tarjetaHoy"
                v-else
                :key="`${m.id}-${versiones[m.id] ?? 0}`"
                v-bind="propsTarjeta(m.id)"
                @cambio="alCambiar"
              />
            </div>
          </div>
        </div>

        <div v-if="metricas" data-entrada class="hoy__actividad">
          <TuActividad :metricas="metricas" />
        </div>
      </div>
    </ion-content>
  </ion-page>
</template>

<style scoped>
.hoy__contenedor {
  max-width: 1040px;
  margin: 0 auto;
  padding-bottom: 24px;
}

.hoy__cabecera {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin: 8px 0 6px;
}

.hoy__fecha {
  margin: 0;
  color: var(--tenue);
  font-size: 12px;
}

.hoy__titulo {
  margin: 2px 0 0;
  font-family: var(--fuente-titulo);
  font-size: 30px;
  font-weight: 600;
  letter-spacing: -0.01em;
}

.hoy__accesos {
  display: flex;
  gap: 4px;
}

.hoy__acceso {
  display: grid;
  place-items: center;
  width: var(--tactil-min);
  height: var(--tactil-min);
  border: 1px solid var(--linea);
  border-radius: 50%;
  color: var(--texto);
  font-size: 20px;
  background: color-mix(in srgb, var(--panel) 70%, transparent);
}

.hoy__acceso:focus-visible,
.hoy__boton:focus-visible {
  outline: 2px solid var(--notas);
  outline-offset: 2px;
}

.hoy__leyenda {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 6px 16px;
  margin: 0 0 18px;
  padding: 0;
  list-style: none;
  color: var(--tenue);
  font-size: 12px;
}

.hoy__leyenda li {
  display: flex;
  align-items: center;
  gap: 6px;
}

.hoy__leyenda i {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  box-shadow: 0 0 8px currentColor;
}

.hoy__leyenda span {
  color: var(--texto);
}

.hoy__leyenda small {
  font-size: 11px;
}

.hoy__estado {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  margin: 0 0 18px;
  text-align: center;
}

.hoy__estado p,
.hoy__aviso {
  margin: 0;
  font-size: 13px;
}

.hoy__error {
  color: var(--alerta);
}

.hoy__pista,
.hoy__aviso {
  color: var(--tenue);
}

.hoy__aviso {
  margin: 0 0 18px;
  text-align: center;
}

.hoy__boton {
  min-height: var(--tactil-min);
  padding: 0 18px;
  border: 1px solid var(--linea);
  border-radius: 12px;
  color: var(--texto);
  font: inherit;
  font-weight: 600;
  background: var(--panel);
  cursor: pointer;
}

.hoy__tarjeta {
  margin-bottom: 14px;
}

.hoy__hueso {
  height: 96px;
  border: 1px solid var(--linea);
  border-radius: 18px;
  background: color-mix(in srgb, var(--texto) 4%, transparent);
}

.hoy__actividad {
  margin-top: 8px;
}

/* En pantallas anchas el núcleo queda a la izquierda y las tarjetas a su lado. */
@media (min-width: 992px) {
  .hoy__cuerpo {
    display: grid;
    grid-template-columns: minmax(280px, 340px) 1fr;
    align-items: start;
    gap: 32px;
  }

  .hoy__nucleo {
    position: sticky;
    top: 0;
  }
}

.solo-lectores {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}
</style>
