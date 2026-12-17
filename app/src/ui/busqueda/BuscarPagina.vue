<script setup lang="ts">
/**
 * Búsqueda global: un campo con espera de 300 ms (desde 2 caracteres), chips de filtro por
 * módulo, resultados con el color de su módulo y «Cargar más».
 *
 * El texto y el filtro se copian a la URL (`?q=…&tipo=…`) cada vez que se consulta: sin
 * `ion-router-outlet` la página se desmonta al abrir un detalle, y así «atrás» vuelve a
 * la misma búsqueda en lugar de a un campo vacío.
 */
import { IonContent, IonIcon, IonPage, IonSpinner } from "@ionic/vue";
import { closeCircle, searchOutline } from "ionicons/icons";
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";

import type { TipoBusqueda } from "../../aplicacion/puertos";
import { usarDependencias } from "../../dependencias";
import type { ResultadoBusqueda } from "../../dominio/modelos";
import { MODULOS } from "../../modulos/registro";
import { DESTINO_BUSCAR } from "../shell/destinos";
import { crearBuscador } from "./buscador";
import {
  filtrosDeBusqueda,
  MAXIMO_CARACTERES,
  MINIMO_CARACTERES,
  moduloDeResultado,
  rutaDeResultado,
  textoMeta,
} from "./filtros";

const deps = usarDependencias();
const route = useRoute();
const router = useRouter();

const buscador = crearBuscador(deps.busqueda);
const { texto, tipo, estado, resultados, total, hayMas, cargandoMas, errorAlCargarMas } = buscador;

const filtros = filtrosDeBusqueda(MODULOS);
const campo = ref<HTMLInputElement | null>(null);

/** «tareas, proyectos y conocimiento», para la ayuda del estado inicial. */
const dondeBusca = computed(() => {
  const nombres = filtros.slice(1).map((f) => f.etiqueta.toLowerCase());
  if (nombres.length <= 1) return nombres.join("");
  return `${nombres.slice(0, -1).join(", ")} y ${nombres.at(-1)}`;
});

const tituloVacio = computed(() => {
  const base = `Nada con «${texto.value.trim()}»`;
  if (tipo.value === "all") return base;
  const filtro = filtros.find((f) => f.tipo === tipo.value);
  return filtro ? `${base} en ${filtro.etiqueta}` : base;
});

function colorDeFiltro(t: TipoBusqueda): string {
  return MODULOS.find((m) => m.busqueda?.tipo === t)?.color ?? DESTINO_BUSCAR.color;
}

interface Fila {
  resultado: ResultadoBusqueda;
  ruta: string | undefined;
  color: string;
  meta: string;
}

const filas = computed<Fila[]>(() =>
  resultados.value.map((r) => {
    const modulo = moduloDeResultado(r, MODULOS);
    return {
      resultado: r,
      ruta: rutaDeResultado(r, MODULOS),
      color: modulo?.color ?? DESTINO_BUSCAR.color,
      meta: textoMeta(r, modulo?.nombre ?? "Otro"),
    };
  }),
);

/** Lo que anuncia el lector de pantalla tras cada consulta. */
const anuncio = computed(() => {
  switch (estado.value) {
    case "cargando":
      return "Buscando…";
    case "listo":
      return total.value === 1 ? "1 resultado" : `${total.value} resultados`;
    case "vacio":
      return "Sin resultados";
    case "error":
      return "No se pudo buscar";
    default:
      return "";
  }
});

function alEscribir(evento: Event): void {
  buscador.escribir((evento.target as HTMLInputElement).value);
}

function limpiarCampo(): void {
  buscador.escribir("");
  campo.value?.focus();
}

// Se guarda en la URL solo lo que de verdad se consultó, no cada tecla.
watch(estado, (nuevo) => {
  if (nuevo !== "cargando") return;
  const query: Record<string, string> = { q: texto.value.trim() };
  if (tipo.value !== "all") query.tipo = tipo.value;
  void router.replace({ query });
});

onMounted(() => {
  const q = typeof route.query.q === "string" ? route.query.q.slice(0, MAXIMO_CARACTERES) : "";
  const t = route.query.tipo;
  const filtro = filtros.find((f) => f.tipo === t);
  if (filtro) buscador.elegirTipo(filtro.tipo);
  if (q) buscador.escribir(q);
  campo.value?.focus();
});

onBeforeUnmount(() => buscador.destruir());
</script>

<template>
  <ion-page>
    <ion-content class="ion-padding">
      <h1 data-entrada class="buscar__titulo">Buscar</h1>

      <form data-entrada class="buscar__form" role="search" @submit.prevent>
        <label for="buscar-campo" class="buscar__oculto">Buscar en Personal OS</label>
        <ion-icon class="buscar__lupa" :icon="searchOutline" aria-hidden="true" />
        <input
          id="buscar-campo"
          ref="campo"
          class="buscar__campo"
          type="search"
          :value="texto"
          :maxlength="MAXIMO_CARACTERES"
          placeholder="Tareas, proyectos, notas…"
          autocomplete="off"
          autocapitalize="off"
          spellcheck="false"
          enterkeyhint="search"
          aria-describedby="buscar-estado"
          @input="alEscribir"
        />
        <button
          v-if="texto"
          type="button"
          class="buscar__limpiar"
          aria-label="Borrar búsqueda"
          @click="limpiarCampo"
        >
          <ion-icon :icon="closeCircle" aria-hidden="true" />
        </button>
      </form>

      <div data-entrada class="buscar__chips" role="group" aria-label="Filtrar por tipo">
        <button
          v-for="f in filtros"
          :key="f.tipo"
          type="button"
          class="buscar__chip"
          :class="{ 'buscar__chip--activo': f.tipo === tipo }"
          :style="{ '--c': colorDeFiltro(f.tipo) }"
          :aria-pressed="f.tipo === tipo ? 'true' : 'false'"
          @click="buscador.elegirTipo(f.tipo)"
        >
          {{ f.etiqueta }}
        </button>
      </div>

      <p id="buscar-estado" class="buscar__oculto" role="status" aria-live="polite">
        {{ anuncio }}
      </p>

      <section data-entrada class="buscar__zona" aria-label="Resultados">
        <div v-if="estado === 'inicial'" class="buscar__aviso">
          <p class="buscar__aviso-titulo">Encuentra lo que guardaste</p>
          <p>
            Busca a la vez en {{ dondeBusca }}. Escribe al menos {{ MINIMO_CARACTERES }} letras; da
            igual si usas tildes o mayúsculas.
          </p>
        </div>

        <p v-else-if="estado === 'corto'" class="buscar__aviso">
          Escribe al menos {{ MINIMO_CARACTERES }} letras para buscar.
        </p>

        <div v-else-if="estado === 'cargando'" class="buscar__aviso buscar__cargando">
          <ion-spinner name="dots" aria-hidden="true" />
          <span>Buscando…</span>
        </div>

        <div v-else-if="estado === 'error'" class="buscar__aviso" role="alert">
          <p class="buscar__aviso-titulo">No pudimos buscar</p>
          <p>Revisa tu conexión e inténtalo de nuevo.</p>
          <button type="button" class="buscar__boton" @click="buscador.reintentar()">
            Reintentar
          </button>
        </div>

        <div v-else-if="estado === 'vacio'" class="buscar__aviso">
          <p class="buscar__aviso-titulo">{{ tituloVacio }}</p>
          <template v-if="tipo !== 'all'">
            <p>Puede que esté en otro módulo.</p>
            <button type="button" class="buscar__boton" @click="buscador.elegirTipo('all')">
              Buscar en todo
            </button>
          </template>
          <p v-else>
            Prueba con una palabra más corta o con otra parecida. Ojo con la ñ: «año» y «ano» no son
            lo mismo.
          </p>
        </div>

        <template v-else>
          <p class="buscar__total">
            {{ total === 1 ? "1 resultado" : `${total} resultados` }}
          </p>
          <ul class="buscar__lista">
            <li v-for="f in filas" :key="`${f.resultado.kind}:${f.resultado.id}`">
              <component
                :is="f.ruta ? RouterLink : 'div'"
                :to="f.ruta"
                class="buscar__resultado"
                :style="{ '--c': f.color }"
              >
                <span class="buscar__meta">{{ f.meta }}</span>
                <span class="buscar__nombre">{{ f.resultado.title }}</span>
                <span v-if="f.resultado.snippet" class="buscar__extracto">
                  {{ f.resultado.snippet }}
                </span>
              </component>
            </li>
          </ul>

          <div v-if="hayMas || errorAlCargarMas" class="buscar__mas">
            <p v-if="errorAlCargarMas" class="buscar__error" role="alert">
              No se pudieron traer más resultados.
            </p>
            <button
              type="button"
              class="buscar__boton"
              :disabled="cargandoMas"
              @click="buscador.cargarMas()"
            >
              {{ cargandoMas ? "Cargando…" : errorAlCargarMas ? "Reintentar" : "Cargar más" }}
            </button>
          </div>
        </template>
      </section>
    </ion-content>
  </ion-page>
</template>

<style scoped>
.buscar__titulo {
  margin: 8px 0 16px;
  font-size: 28px;
  font-weight: 600;
}

.buscar__oculto {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

.buscar__form {
  position: relative;
  display: flex;
  align-items: center;
  max-width: 720px;
}

.buscar__lupa {
  position: absolute;
  left: 16px;
  color: var(--tenue);
  font-size: 20px;
  pointer-events: none;
}

.buscar__campo {
  width: 100%;
  min-height: 52px;
  padding: 0 52px 0 48px;
  border: 1px solid var(--linea);
  border-radius: 16px;
  background: color-mix(in srgb, var(--panel) 80%, transparent);
  color: var(--texto);
  font: inherit;
  font-size: 16px; /* 16 px evita el zoom automático de iOS/Android al enfocar */
  transition: border-color 0.2s;
}

.buscar__campo::placeholder {
  color: var(--tenue);
}

/* La «x» nativa del navegador se reemplaza por el botón propio, que tiene 44 px. */
.buscar__campo::-webkit-search-cancel-button {
  appearance: none;
}

.buscar__campo:focus-visible {
  border-color: var(--notas);
  outline: 2px solid var(--notas);
  outline-offset: 2px;
}

.buscar__limpiar {
  position: absolute;
  right: 4px;
  display: grid;
  place-items: center;
  width: var(--tactil-min);
  height: var(--tactil-min);
  border: 0;
  border-radius: 12px;
  background: transparent;
  color: var(--tenue);
  font-size: 20px;
  cursor: pointer;
}

.buscar__chips {
  display: flex;
  gap: 8px;
  margin: 14px 0 18px;
  overflow-x: auto;
  scrollbar-width: none;
}

.buscar__chip {
  flex: none;
  min-height: var(--tactil-min);
  padding: 0 16px;
  border: 1px solid var(--linea);
  border-radius: 999px;
  background: transparent;
  color: var(--tenue);
  font: inherit;
  font-size: 14px;
  cursor: pointer;
  transition:
    color 0.2s,
    background-color 0.2s,
    border-color 0.2s;
}

.buscar__chip--activo {
  border-color: var(--c);
  background: color-mix(in srgb, var(--c) 16%, transparent);
  color: var(--c);
  font-weight: 700;
}

.buscar__chip:focus-visible,
.buscar__limpiar:focus-visible,
.buscar__boton:focus-visible,
.buscar__resultado:focus-visible {
  outline: 2px solid var(--c, var(--notas));
  outline-offset: 2px;
}

.buscar__zona {
  max-width: 720px;
}

.buscar__aviso {
  margin: 0;
  padding: 20px;
  border: 1px dashed var(--linea);
  border-radius: 20px;
  color: var(--tenue);
  line-height: 1.5;
}

.buscar__aviso p {
  margin: 0 0 8px;
}

.buscar__aviso p:last-child {
  margin-bottom: 0;
}

.buscar__aviso-titulo {
  color: var(--texto);
  font-weight: 700;
}

.buscar__cargando {
  display: flex;
  align-items: center;
  gap: 10px;
}

.buscar__total {
  margin: 0 0 10px;
  color: var(--tenue);
  font-size: 13px;
}

.buscar__lista {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}

/* Tarjeta con la franja luminosa del módulo, como en el prototipo. */
.buscar__resultado {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-height: var(--tactil-min);
  padding: 14px 16px 14px 20px;
  border: 1px solid var(--linea);
  border-radius: 18px;
  background: linear-gradient(160deg, rgba(255, 255, 255, 0.05), rgba(255, 255, 255, 0.01));
  color: var(--texto);
  text-decoration: none;
  transition: border-color 0.2s;
}

.buscar__resultado::before {
  content: "";
  position: absolute;
  left: 0;
  top: 14px;
  bottom: 14px;
  width: 3px;
  border-radius: 0 3px 3px 0;
  background: var(--c);
  box-shadow: 0 0 12px var(--c);
}

a.buscar__resultado:hover {
  border-color: color-mix(in srgb, var(--c) 60%, transparent);
}

.buscar__meta {
  color: var(--c);
  font-size: 12px;
  font-weight: 700;
}

.buscar__nombre {
  font-size: 15px;
  font-weight: 600;
  overflow-wrap: anywhere;
}

.buscar__extracto {
  display: -webkit-box;
  overflow: hidden;
  color: var(--tenue);
  font-size: 13px;
  line-height: 1.45;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
}

.buscar__mas {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  margin: 18px 0 8px;
}

.buscar__error {
  margin: 0;
  color: var(--alerta);
  font-size: 13px;
}

.buscar__boton {
  min-height: var(--tactil-min);
  margin-top: 4px;
  padding: 0 20px;
  border: 1px solid var(--linea);
  border-radius: 999px;
  background: var(--panel);
  color: var(--texto);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}

.buscar__boton:disabled {
  opacity: 0.6;
  cursor: progress;
}

@media (prefers-reduced-motion: reduce) {
  .buscar__campo,
  .buscar__chip,
  .buscar__resultado {
    transition: none;
  }
}
</style>
