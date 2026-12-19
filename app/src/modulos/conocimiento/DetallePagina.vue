<script setup lang="ts">
/**
 * Detalle de una nota. El contenido es texto plano, igual que en la app anterior: se pinta
 * con interpolación (Vue lo escapa) y `white-space: pre-wrap` para respetar los saltos de
 * línea. Nunca `v-html`: una nota con `<script>` o `<img onerror>` se ve como texto.
 */
import { alertController, IonContent, IonIcon, IonPage } from "@ionic/vue";
import { arrowBackOutline, createOutline, trashOutline } from "ionicons/icons";
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";

import { mensajeDeFallo, tipoDeFallo } from "../../aplicacion/conocimiento/errores";
import { usarDependencias } from "../../dependencias";
import { KNOWLEDGE_CATEGORY_LABELS } from "../../dominio/constantes";
import type { NotaConocimiento } from "../../dominio/modelos";
import { alVolver } from "../../ui/shell/al-volver";
import { usarAvisoCambio } from "../../ui/shell/cambios-paneles";
import { rutaEditar, rutaLista, volverA } from "./navegacion";
import "./conocimiento.css";

const { conocimiento } = usarDependencias();
const avisarCambio = usarAvisoCambio();
const route = useRoute();
const router = useRouter();

const id = computed(() => String(route.params.id ?? ""));
const nota = ref<NotaConocimiento | null>(null);
const estado = ref<"cargando" | "listo" | "error">("cargando");
const error = ref("");
/** Con un 404 no tiene sentido «Reintentar»: se ofrece volver a la lista. */
const noExiste = ref(false);
const borrando = ref(false);
const errorBorrar = ref("");
let activa = true;

const fechaLarga = new Intl.DateTimeFormat("es", { dateStyle: "long", timeStyle: "short" });

async function cargar(): Promise<void> {
  estado.value = "cargando";
  try {
    const encontrada = await conocimiento.obtener(id.value);
    if (!activa) return;
    nota.value = encontrada;
    estado.value = "listo";
  } catch (causa) {
    if (!activa) return;
    noExiste.value = tipoDeFallo(causa) === "no-encontrada";
    error.value = mensajeDeFallo(causa, "No se pudo cargar la nota.");
    estado.value = "error";
  }
}

async function borrar(): Promise<void> {
  if (!nota.value || borrando.value) return;
  borrando.value = true;
  errorBorrar.value = "";
  try {
    await conocimiento.borrar(nota.value.id);
    avisarCambio();
    await volverA(router, rutaLista);
  } catch (causa) {
    if (activa) errorBorrar.value = mensajeDeFallo(causa, "No se pudo borrar la nota.");
  } finally {
    if (activa) borrando.value = false;
  }
}

/**
 * La confirmación es un `ion-alert`: el botón «atrás» de Android lo cierra en vez de salir
 * de la pantalla (foco de revisión 5) y lleva el foco y el rol de diálogo de serie.
 */
async function confirmarBorrado(): Promise<void> {
  if (!nota.value) return;
  const alerta = await alertController.create({
    header: "Borrar nota",
    message: `¿Seguro que quieres borrar «${nota.value.title}»? No se puede deshacer.`,
    buttons: [
      { text: "Cancelar", role: "cancel" },
      { text: "Borrar", role: "destructive", handler: () => void borrar() },
    ],
  });
  await alerta.present();
}

onMounted(() => void cargar());
alVolver(() => void cargar());
onBeforeUnmount(() => {
  activa = false;
});
</script>

<template>
  <ion-page class="conocimiento">
    <ion-content>
      <div class="conocimiento__contenido">
        <router-link data-entrada :to="rutaLista" class="detalle__volver">
          <ion-icon :icon="arrowBackOutline" aria-hidden="true" />
          Conocimiento
        </router-link>

        <div v-if="estado === 'cargando'" data-entrada aria-busy="true">
          <p class="conocimiento__solo-lectores" role="status">Cargando nota…</p>
          <div class="conocimiento__hueso" aria-hidden="true" />
          <div class="conocimiento__hueso detalle__hueso-alto" aria-hidden="true" />
        </div>

        <div
          v-else-if="estado === 'error'"
          data-entrada
          class="conocimiento__aviso conocimiento__aviso--error"
          role="alert"
        >
          <p>{{ error }}</p>
          <router-link v-if="noExiste" :to="rutaLista" class="conocimiento__boton">
            Volver a Conocimiento
          </router-link>
          <button v-else type="button" class="conocimiento__boton" @click="cargar">
            Reintentar
          </button>
        </div>

        <article v-else-if="nota" class="detalle">
          <header data-entrada class="detalle__cabecera">
            <p class="conocimiento__subtitulo detalle__categoria">
              {{ KNOWLEDGE_CATEGORY_LABELS[nota.category] }}
            </p>
            <h1 class="conocimiento__titulo">{{ nota.title }}</h1>
            <ul v-if="nota.tags.length > 0" class="conocimiento__etiquetas" aria-label="Etiquetas">
              <li v-for="t in nota.tags" :key="t" class="conocimiento__etiqueta">#{{ t }}</li>
            </ul>
          </header>

          <div data-entrada class="detalle__acciones">
            <router-link :to="rutaEditar(nota.id)" class="conocimiento__boton">
              <ion-icon :icon="createOutline" aria-hidden="true" />
              Editar
            </router-link>
            <button
              type="button"
              class="conocimiento__boton conocimiento__boton--peligro"
              :disabled="borrando"
              @click="confirmarBorrado"
            >
              <ion-icon :icon="trashOutline" aria-hidden="true" />
              {{ borrando ? "Borrando…" : "Borrar" }}
            </button>
          </div>
          <p v-if="errorBorrar" class="detalle__error" role="alert">{{ errorBorrar }}</p>

          <div data-entrada class="conocimiento__tarjeta detalle__cuerpo">
            <p v-if="nota.content" class="detalle__texto">{{ nota.content }}</p>
            <p v-else class="detalle__vacio">Sin contenido.</p>
          </div>

          <dl data-entrada class="detalle__fechas">
            <div>
              <dt>Creada</dt>
              <dd>{{ fechaLarga.format(new Date(nota.createdAt)) }}</dd>
            </div>
            <div>
              <dt>Actualizada</dt>
              <dd>{{ fechaLarga.format(new Date(nota.updatedAt)) }}</dd>
            </div>
          </dl>
        </article>
      </div>
    </ion-content>
  </ion-page>
</template>

<style scoped>
.detalle__volver {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: var(--tactil-min);
  margin: -8px 0 8px;
  color: var(--tenue);
  font-size: 14px;
  text-decoration: none;
}

.detalle__cabecera {
  margin-bottom: 16px;
}

.detalle__categoria {
  color: var(--notas);
  font-weight: 700;
}

.detalle__acciones {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 16px;
}

.detalle__error {
  margin: 0 0 16px;
  color: var(--alerta);
  font-size: 14px;
}

.detalle__cuerpo {
  padding: 18px 18px 18px 20px;
}

/* Texto plano con sus saltos de línea, como en la app anterior. */
.detalle__texto {
  margin: 0;
  font-size: 15px;
  line-height: 1.6;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.detalle__vacio {
  margin: 0;
  color: var(--tenue);
}

.detalle__hueso-alto {
  height: 220px;
}

.detalle__fechas {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 24px;
  margin: 8px 0 0;
  color: var(--tenue);
  font-size: 13px;
}

.detalle__fechas dt {
  font-weight: 700;
}

.detalle__fechas dd {
  margin: 0;
}
</style>
