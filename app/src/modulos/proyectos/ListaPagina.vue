<script setup lang="ts">
/**
 * Lista de proyectos con filtro por estado (chips). El filtro vive en `?estado=` para que
 * al volver del detalle con «atrás» la lista siga filtrada igual.
 *
 * En pantallas anchas la lista queda montada junto al detalle (`DosPaneles`): ahí la query
 * es la del detalle, así que solo se lee y se escribe mientras la ruta es la lista; si no,
 * el filtro vive solo en la página. Recarga cuando el panel de al lado avisa un cambio.
 */
import { IonContent, IonIcon, IonPage } from "@ionic/vue";
import { addOutline } from "ionicons/icons";
import { computed, onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";

import { mensajeDeCarga } from "../../aplicacion/proyectos/presentacion";
import { usarDependencias } from "../../dependencias";
import {
  PROJECT_STATUS_LABELS,
  PROJECT_STATUSES,
  type ProjectStatus,
} from "../../dominio/constantes";
import type { MetaLista, Proyecto } from "../../dominio/modelos";
import { alVolver } from "../../ui/shell/al-volver";
import { alCambiarDatos } from "../../ui/shell/cambios-paneles";
import AvisoProyectos from "./AvisoProyectos.vue";
import { fechaCorta } from "./fechas";
import "./proyectos.css";

const TAMANO_PAGINA = 50;

const { proyectos: puerto } = usarDependencias();
const route = useRoute();
const router = useRouter();

function estadoDeRuta(): ProjectStatus | null {
  const valor = route.query.estado;
  return typeof valor === "string" && (PROJECT_STATUSES as readonly string[]).includes(valor)
    ? (valor as ProjectStatus)
    : null;
}

const estado = ref<ProjectStatus | null>(estadoDeRuta());
const proyectos = ref<Proyecto[]>([]);
const meta = ref<MetaLista | null>(null);
const cargando = ref(true);
const cargandoMas = ref(false);
const error = ref<string | null>(null);
const enCurso = ref<number | null>(null);

/** Cada carga sube el turno: una respuesta vieja (filtro anterior) no pisa la nueva. */
let turno = 0;

async function cargar(): Promise<void> {
  const mio = ++turno;
  cargando.value = true;
  error.value = null;
  // Al cambiar de filtro se vacía la lista: así el esqueleto deja claro que es otra consulta
  // y un error posterior solo puede venir de «Cargar más».
  proyectos.value = [];
  meta.value = null;
  try {
    const pagina = await puerto.listar({
      status: estado.value ?? undefined,
      page: 1,
      pageSize: TAMANO_PAGINA,
    });
    if (mio !== turno) return;
    proyectos.value = pagina.items;
    meta.value = pagina.meta;
  } catch (e) {
    if (mio !== turno) return;
    error.value = mensajeDeCarga(e, "los proyectos");
  } finally {
    if (mio === turno) cargando.value = false;
  }
}

async function cargarMas(): Promise<void> {
  if (!meta.value || cargandoMas.value) return;
  const mio = turno;
  cargandoMas.value = true;
  try {
    const pagina = await puerto.listar({
      status: estado.value ?? undefined,
      page: meta.value.page + 1,
      pageSize: TAMANO_PAGINA,
    });
    if (mio !== turno) return;
    proyectos.value = [...proyectos.value, ...pagina.items];
    meta.value = pagina.meta;
  } catch (e) {
    if (mio === turno) error.value = mensajeDeCarga(e, "más proyectos");
  } finally {
    cargandoMas.value = false;
  }
}

/** El «N en curso» de la cabecera; si falla, simplemente no se muestra. */
async function contarEnCurso(): Promise<void> {
  try {
    const pagina = await puerto.listar({ status: "in_progress", page: 1, pageSize: 1 });
    enCurso.value = pagina.meta.total;
  } catch {
    enCurso.value = null;
  }
}

/** La lista es `/proyectos`; con dos paneles también se ve junto a un detalle. */
const enLaLista = () => route.path === "/proyectos";

function filtrar(nuevo: ProjectStatus | null): void {
  if (nuevo === estado.value) return;
  if (enLaLista()) {
    void router.replace({ query: { ...route.query, estado: nuevo ?? undefined } });
    return;
  }
  estado.value = nuevo;
  void cargar();
}

watch(
  () => route.query.estado,
  () => {
    // Abrir otro proyecto cambia la query; el filtro de la lista no debe seguirla.
    if (!enLaLista()) return;
    const nuevo = estadoDeRuta();
    if (nuevo === estado.value) return;
    estado.value = nuevo;
    void cargar();
  },
);

onMounted(() => {
  void cargar();
  void contarEnCurso();
});

function recargar(): void {
  void cargar();
  void contarEnCurso();
}
alCambiarDatos(recargar);
alVolver(recargar);

const hayMas = computed(() => meta.value !== null && meta.value.page < meta.value.totalPages);
const vacio = computed(() => !cargando.value && !error.value && proyectos.value.length === 0);
const eyebrow = computed(() =>
  enCurso.value === null ? "Tus proyectos" : `${enCurso.value} en curso`,
);
</script>

<template>
  <ion-page>
    <ion-content>
      <div class="pry">
        <header class="pry__cabecera">
          <div>
            <p data-entrada class="pry__eyebrow">{{ eyebrow }}</p>
            <h1 data-entrada class="pry__titulo">Proyectos</h1>
          </div>
          <router-link data-entrada class="pry__boton" to="/proyectos/nuevo">
            <ion-icon :icon="addOutline" aria-hidden="true" />
            Nuevo proyecto
          </router-link>
        </header>

        <div data-entrada class="pry__chips" role="group" aria-label="Filtrar por estado">
          <button
            type="button"
            class="pry__chip"
            :aria-pressed="estado === null"
            @click="filtrar(null)"
          >
            Todos
          </button>
          <button
            v-for="valor in PROJECT_STATUSES"
            :key="valor"
            type="button"
            class="pry__chip"
            :data-estado="valor"
            :aria-pressed="estado === valor"
            @click="filtrar(valor)"
          >
            {{ PROJECT_STATUS_LABELS[valor] }}
          </button>
        </div>

        <div v-if="cargando && proyectos.length === 0" aria-busy="true">
          <p class="pry__oculto" role="status">Cargando proyectos…</p>
          <div v-for="n in 3" :key="n" class="pry__hueco" aria-hidden="true" />
        </div>

        <aviso-proyectos v-else-if="error && proyectos.length === 0" :titulo="error" error>
          <button type="button" class="pry__boton" @click="cargar">Reintentar</button>
        </aviso-proyectos>

        <aviso-proyectos
          v-else-if="vacio && estado"
          :titulo="`No hay proyectos en «${PROJECT_STATUS_LABELS[estado]}».`"
          texto="Prueba con otro estado o mira todos tus proyectos."
        >
          <button type="button" class="pry__boton pry__boton--fantasma" @click="filtrar(null)">
            Ver todos
          </button>
        </aviso-proyectos>

        <aviso-proyectos
          v-else-if="vacio"
          titulo="Todavía no hay proyectos."
          texto="Crea el primero para dar seguimiento a una idea."
        >
          <router-link class="pry__boton" to="/proyectos/nuevo">Crear el primero</router-link>
        </aviso-proyectos>

        <template v-else>
          <p v-if="cargando" class="pry__oculto" role="status">Actualizando proyectos…</p>
          <ul class="pry__lista" :aria-busy="cargando">
            <li v-for="p in proyectos" :key="p.id" data-entrada>
              <router-link
                class="pry__tarjeta"
                :class="`pry__estado--${p.status}`"
                :to="`/proyectos/${p.id}`"
              >
                <span class="pry__estado">{{ PROJECT_STATUS_LABELS[p.status] }}</span>
                <h2 class="pry__nombre">{{ p.name }}</h2>
                <p v-if="p.description" class="pry__resumen">{{ p.description }}</p>
                <div v-if="p.technologies.length" class="pry__chips pry__chips--envuelve">
                  <span v-for="t in p.technologies" :key="t" class="pry__tec">{{ t }}</span>
                </div>
                <p class="pry__meta">Actualizado el {{ fechaCorta(p.updatedAt) }}</p>
              </router-link>
            </li>
          </ul>

          <aviso-proyectos v-if="error" :titulo="error" error>
            <button type="button" class="pry__boton" @click="cargarMas">Reintentar</button>
          </aviso-proyectos>
          <button
            v-else-if="hayMas"
            type="button"
            class="pry__boton pry__boton--fantasma pry__mas"
            :disabled="cargandoMas"
            @click="cargarMas"
          >
            {{ cargandoMas ? "Cargando…" : "Cargar más" }}
          </button>
        </template>
      </div>
    </ion-content>
  </ion-page>
</template>

<style scoped>
.pry__lista {
  margin: 0;
  padding: 0;
  list-style: none;
}

.pry__mas {
  width: 100%;
}
</style>
