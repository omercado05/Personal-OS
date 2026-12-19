<script setup lang="ts">
/**
 * Lista de notas: filtros por categoría (chips), etiqueta (selector) y texto (con espera de
 * 300 ms para no pedir una búsqueda por cada tecla), agrupada por recencia. Las notas
 * llegan ordenadas por `updatedAt` descendente, que es el orden que necesitan los grupos.
 */
import { IonContent, IonIcon, IonPage, IonSearchbar, IonSelect, IonSelectOption } from "@ionic/vue";
import { addOutline } from "ionicons/icons";
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { RouterLink } from "vue-router";

import { mensajeDeFallo } from "../../aplicacion/conocimiento/errores";
import { agruparPorRecencia } from "../../aplicacion/conocimiento/recencia";
import { haceCuanto } from "../../aplicacion/conocimiento/tiempo";
import { usarDependencias } from "../../dependencias";
import {
  KNOWLEDGE_CATEGORIES,
  KNOWLEDGE_CATEGORY_LABELS,
  type KnowledgeCategory,
} from "../../dominio/constantes";
import type { Etiqueta, MetaLista, NotaConocimiento } from "../../dominio/modelos";
import { alVolver } from "../../ui/shell/al-volver";
import { alCambiarDatos } from "../../ui/shell/cambios-paneles";
import { rutaDetalle, rutaNueva } from "./navegacion";
import "./conocimiento.css";

const ESPERA_BUSQUEDA_MS = 300;
const POR_PAGINA = 20;
const LARGO_EXTRACTO = 140;
/** Valor del selector para «sin filtro de etiqueta» (ion-select no admite `""` bien). */
const TODAS = "__todas__";

const { conocimiento } = usarDependencias();

const texto = ref("");
const busqueda = ref("");
const categoria = ref<KnowledgeCategory | null>(null);
const etiqueta = ref(TODAS);

const notas = ref<NotaConocimiento[]>([]);
const meta = ref<MetaLista | null>(null);
const estado = ref<"cargando" | "listo" | "error">("cargando");
const error = ref("");
const cargandoMas = ref(false);
const errorMas = ref("");
const etiquetas = ref<Etiqueta[]>([]);

const hayFiltros = computed(
  () => busqueda.value !== "" || categoria.value !== null || etiqueta.value !== TODAS,
);
const grupos = computed(() => agruparPorRecencia(notas.value, (n) => n.updatedAt));
const quedanMas = computed(() => (meta.value ? meta.value.page < meta.value.totalPages : false));
const conteo = computed(() => {
  if (!meta.value) return "Tus notas";
  const total = meta.value.total;
  return `${total} ${total === 1 ? "nota" : "notas"}`;
});

/** Cada carga lleva un número: si llega tarde la respuesta de un filtro viejo, se descarta. */
let solicitud = 0;

async function cargar(pagina = 1): Promise<void> {
  const actual = ++solicitud;
  if (pagina === 1) {
    estado.value = "cargando";
    errorMas.value = "";
  } else {
    cargandoMas.value = true;
    errorMas.value = "";
  }
  try {
    const respuesta = await conocimiento.listar({
      q: busqueda.value || undefined,
      category: categoria.value ?? undefined,
      tag: etiqueta.value === TODAS ? undefined : etiqueta.value,
      page: pagina,
      pageSize: POR_PAGINA,
    });
    if (actual !== solicitud) return;
    notas.value = pagina === 1 ? respuesta.items : [...notas.value, ...respuesta.items];
    meta.value = respuesta.meta;
    estado.value = "listo";
  } catch (causa) {
    if (actual !== solicitud) return;
    if (pagina === 1) {
      error.value = mensajeDeFallo(causa, "No se pudieron cargar las notas.");
      estado.value = "error";
    } else {
      errorMas.value = mensajeDeFallo(causa, "No se pudieron cargar más notas.");
    }
  } finally {
    if (actual === solicitud) cargandoMas.value = false;
  }
}

async function cargarEtiquetas(): Promise<void> {
  try {
    etiquetas.value = await conocimiento.etiquetas();
  } catch {
    // El filtro por etiqueta es opcional: si falla, el selector no aparece y la lista sirve igual.
  }
}

let espera: ReturnType<typeof setTimeout> | null = null;

function cancelarEspera(): void {
  if (espera) clearTimeout(espera);
  espera = null;
}

watch(texto, (valor) => {
  cancelarEspera();
  espera = setTimeout(() => {
    espera = null;
    const limpio = valor.trim();
    if (limpio !== busqueda.value) busqueda.value = limpio;
  }, ESPERA_BUSQUEDA_MS);
});

watch([busqueda, categoria, etiqueta], () => void cargar());

function elegirCategoria(valor: KnowledgeCategory | null): void {
  categoria.value = categoria.value === valor ? null : valor;
}

function limpiarFiltros(): void {
  cancelarEspera();
  texto.value = "";
  busqueda.value = "";
  categoria.value = null;
  etiqueta.value = TODAS;
}

function extracto(contenido: string): string {
  const plano = contenido.replace(/\s+/g, " ").trim();
  return plano.length > LARGO_EXTRACTO ? `${plano.slice(0, LARGO_EXTRACTO).trimEnd()}…` : plano;
}

onMounted(() => {
  void cargar();
  void cargarEtiquetas();
});

// En pantallas anchas la lista queda montada junto al detalle: recarga cuando este avisa.
function recargar(): void {
  void cargar();
  void cargarEtiquetas();
}
alCambiarDatos(recargar);
alVolver(recargar);

onBeforeUnmount(() => {
  cancelarEspera();
  // Invalida la carga en curso para que no escriba en una pantalla que ya no está.
  solicitud++;
});
</script>

<template>
  <ion-page class="conocimiento">
    <ion-content>
      <div class="conocimiento__contenido">
        <header data-entrada class="conocimiento__cabecera">
          <div>
            <p class="conocimiento__subtitulo">{{ conteo }}</p>
            <h1 class="conocimiento__titulo">Conocimiento</h1>
          </div>
          <router-link :to="rutaNueva" class="conocimiento__boton">
            <ion-icon :icon="addOutline" aria-hidden="true" />
            Nueva nota
          </router-link>
        </header>

        <section data-entrada class="lista__filtros" aria-label="Filtros">
          <ion-searchbar
            v-model="texto"
            class="lista__buscador"
            placeholder="Buscar por título o contenido…"
            aria-label="Buscar notas"
            :debounce="0"
          />

          <div class="lista__chips" role="group" aria-label="Filtrar por categoría">
            <button
              type="button"
              class="lista__chip"
              :aria-pressed="categoria === null"
              @click="elegirCategoria(null)"
            >
              Todas
            </button>
            <button
              v-for="valor in KNOWLEDGE_CATEGORIES"
              :key="valor"
              type="button"
              class="lista__chip"
              :aria-pressed="categoria === valor"
              @click="elegirCategoria(valor)"
            >
              {{ KNOWLEDGE_CATEGORY_LABELS[valor] }}
            </button>
          </div>

          <ion-select
            v-if="etiquetas.length > 0"
            v-model="etiqueta"
            class="lista__selector"
            label="Etiqueta"
            label-placement="stacked"
            fill="outline"
            interface="popover"
            cancel-text="Cancelar"
          >
            <ion-select-option :value="TODAS">Todas las etiquetas</ion-select-option>
            <ion-select-option v-for="e in etiquetas" :key="e.id" :value="e.name">
              #{{ e.name }}
            </ion-select-option>
          </ion-select>
        </section>

        <div v-if="estado === 'cargando'" data-entrada aria-busy="true">
          <p class="conocimiento__solo-lectores" role="status">Cargando notas…</p>
          <div v-for="n in 3" :key="n" class="conocimiento__hueso" aria-hidden="true" />
        </div>

        <div
          v-else-if="estado === 'error'"
          data-entrada
          class="conocimiento__aviso conocimiento__aviso--error"
          role="alert"
        >
          <p>{{ error }}</p>
          <button type="button" class="conocimiento__boton" @click="cargar()">Reintentar</button>
        </div>

        <div v-else-if="notas.length === 0" data-entrada class="conocimiento__aviso">
          <template v-if="hayFiltros">
            <p><strong>No hay resultados.</strong></p>
            <p>Ninguna nota coincide con los filtros.</p>
            <button
              type="button"
              class="conocimiento__boton conocimiento__boton--sutil"
              @click="limpiarFiltros"
            >
              Limpiar filtros
            </button>
          </template>
          <template v-else>
            <p><strong>Todavía no tienes notas.</strong></p>
            <p>Guarda aquí lo que aprendes: comandos, recetas, ideas.</p>
            <router-link :to="rutaNueva" class="conocimiento__boton">Crear la primera</router-link>
          </template>
        </div>

        <template v-else>
          <section
            v-for="grupo in grupos"
            :key="grupo.clave"
            data-entrada
            class="lista__grupo"
            :aria-labelledby="`grupo-${grupo.clave}`"
          >
            <h2 :id="`grupo-${grupo.clave}`" class="lista__grupo-titulo">{{ grupo.etiqueta }}</h2>
            <ul class="lista__notas">
              <li v-for="nota in grupo.items" :key="nota.id">
                <router-link :to="rutaDetalle(nota.id)" class="conocimiento__tarjeta lista__nota">
                  <span class="conocimiento__meta">
                    {{ KNOWLEDGE_CATEGORY_LABELS[nota.category] }}
                    <em>{{ haceCuanto(nota.updatedAt) }}</em>
                  </span>
                  <span class="lista__nota-titulo">{{ nota.title }}</span>
                  <span v-if="nota.content" class="lista__nota-extracto">
                    {{ extracto(nota.content) }}
                  </span>
                  <span v-if="nota.tags.length > 0" class="conocimiento__etiquetas">
                    <span v-for="t in nota.tags" :key="t" class="conocimiento__etiqueta">
                      #{{ t }}
                    </span>
                  </span>
                </router-link>
              </li>
            </ul>
          </section>

          <div v-if="quedanMas || errorMas" class="lista__mas">
            <p v-if="errorMas" class="lista__error-mas" role="alert">{{ errorMas }}</p>
            <button
              type="button"
              class="conocimiento__boton conocimiento__boton--sutil"
              :disabled="cargandoMas"
              @click="cargar((meta?.page ?? 0) + 1)"
            >
              {{ cargandoMas ? "Cargando…" : errorMas ? "Reintentar" : "Cargar más" }}
            </button>
          </div>
        </template>
      </div>
    </ion-content>
  </ion-page>
</template>

<style scoped>
.lista__filtros {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-bottom: 20px;
}

.lista__buscador {
  --background: var(--panel);
  --border-radius: 14px;
  --color: var(--texto);
  --placeholder-color: var(--tenue);
  --icon-color: var(--tenue);
  padding: 0;
  min-height: var(--tactil-min);
}

/* Fila de chips con scroll horizontal en móvil; en pantallas anchas se reparte en líneas. */
.lista__chips {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding-bottom: 4px;
  scrollbar-width: none;
}

.lista__chips::-webkit-scrollbar {
  display: none;
}

@media (min-width: 992px) {
  .lista__chips {
    flex-wrap: wrap;
    overflow-x: visible;
  }
}

.lista__chip {
  flex: none;
  min-height: var(--tactil-min);
  padding: 0 14px;
  border: 1px solid var(--linea);
  border-radius: 999px;
  background: transparent;
  color: var(--tenue);
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.lista__chip[aria-pressed="true"] {
  border-color: var(--notas);
  background: color-mix(in srgb, var(--notas) 20%, transparent);
  color: var(--texto);
}

.lista__selector {
  --border-color: var(--linea);
  --highlight-color-focused: var(--notas);
  min-height: var(--tactil-min);
  max-width: 320px;
}

.lista__grupo-titulo {
  margin: 18px 0 10px;
  color: var(--tenue);
  font-family: var(--fuente-texto);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.lista__notas {
  margin: 0;
  padding: 0;
  list-style: none;
}

.lista__nota-titulo {
  display: block;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.lista__nota-extracto {
  display: block;
  margin-top: 4px;
  color: var(--tenue);
  font-size: 13px;
  line-height: 1.45;
  overflow-wrap: anywhere;
}

.lista__mas {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
}

.lista__error-mas {
  margin: 0;
  color: var(--alerta);
  font-size: 13px;
}
</style>
