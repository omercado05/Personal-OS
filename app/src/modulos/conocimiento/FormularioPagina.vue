<script setup lang="ts">
/**
 * Crear o editar una nota: con `:id` en la ruta edita, sin él crea. Valida lo mismo que el
 * backend antes de enviar, y al guardar vuelve al detalle sin dejar el formulario en el
 * historial.
 */
import { IonContent, IonInput, IonPage, IonSelect, IonSelectOption, IonTextarea } from "@ionic/vue";
import { computed, onBeforeUnmount, onMounted, reactive, ref } from "vue";
import { useRoute, useRouter } from "vue-router";

import { mensajeDeFallo, tipoDeFallo } from "../../aplicacion/conocimiento/errores";
import {
  entradaDeFormulario,
  LARGO_MAXIMO_TITULO,
  validarNota,
  type ErroresNota,
  type FormularioNota,
} from "../../aplicacion/conocimiento/notas";
import { usarDependencias } from "../../dependencias";
import { KNOWLEDGE_CATEGORIES, KNOWLEDGE_CATEGORY_LABELS } from "../../dominio/constantes";
import { usarAvisoCambio } from "../../ui/shell/cambios-paneles";
import { rutaDetalle, rutaLista, volverA } from "./navegacion";
import "./conocimiento.css";

const { conocimiento } = usarDependencias();
const avisarCambio = usarAvisoCambio();
const route = useRoute();
const router = useRouter();

const id = computed(() => (route.params.id ? String(route.params.id) : null));
const editando = computed(() => id.value !== null);

const formulario = reactive<FormularioNota>({
  titulo: "",
  categoria: "Other",
  contenido: "",
  etiquetas: "",
});
const errores = ref<ErroresNota>({});
const estado = ref<"cargando" | "listo" | "error">(editando.value ? "cargando" : "listo");
const errorCarga = ref("");
const noExiste = ref(false);
const guardando = ref(false);
const errorGuardar = ref("");
let activa = true;

async function cargar(): Promise<void> {
  if (!id.value) return;
  estado.value = "cargando";
  try {
    const nota = await conocimiento.obtener(id.value);
    if (!activa) return;
    Object.assign(formulario, {
      titulo: nota.title,
      categoria: nota.category,
      contenido: nota.content,
      etiquetas: nota.tags.join(", "),
    });
    estado.value = "listo";
  } catch (causa) {
    if (!activa) return;
    noExiste.value = tipoDeFallo(causa) === "no-encontrada";
    errorCarga.value = mensajeDeFallo(causa, "No se pudo cargar la nota.");
    estado.value = "error";
  }
}

async function guardar(): Promise<void> {
  if (guardando.value) return;
  errores.value = validarNota(formulario);
  if (Object.keys(errores.value).length > 0) return;

  guardando.value = true;
  errorGuardar.value = "";
  try {
    const entrada = entradaDeFormulario(formulario);
    const nota = id.value
      ? await conocimiento.actualizar(id.value, entrada)
      : await conocimiento.crear(entrada);
    avisarCambio();
    if (!activa) return;
    // Al crear se reemplaza el formulario por el detalle: «atrás» lleva a la lista.
    await volverA(router, rutaDetalle(nota.id));
  } catch (causa) {
    if (activa) errorGuardar.value = mensajeDeFallo(causa, "No se pudo guardar la nota.");
  } finally {
    if (activa) guardando.value = false;
  }
}

function cancelar(): void {
  void volverA(router, id.value ? rutaDetalle(id.value) : rutaLista);
}

onMounted(() => void cargar());
onBeforeUnmount(() => {
  activa = false;
});
</script>

<template>
  <ion-page class="conocimiento">
    <ion-content>
      <div class="conocimiento__contenido">
        <header data-entrada class="formulario__cabecera">
          <p class="conocimiento__subtitulo">Conocimiento</p>
          <h1 class="conocimiento__titulo">{{ editando ? "Editar nota" : "Nueva nota" }}</h1>
        </header>

        <div v-if="estado === 'cargando'" data-entrada aria-busy="true">
          <p class="conocimiento__solo-lectores" role="status">Cargando nota…</p>
          <div v-for="n in 3" :key="n" class="conocimiento__hueso" aria-hidden="true" />
        </div>

        <div
          v-else-if="estado === 'error'"
          data-entrada
          class="conocimiento__aviso conocimiento__aviso--error"
          role="alert"
        >
          <p>{{ errorCarga }}</p>
          <button
            v-if="noExiste"
            type="button"
            class="conocimiento__boton"
            @click="volverA(router, rutaLista)"
          >
            Volver a Conocimiento
          </button>
          <button v-else type="button" class="conocimiento__boton" @click="cargar">
            Reintentar
          </button>
        </div>

        <form v-else class="formulario" novalidate @submit.prevent="guardar">
          <p v-if="errorGuardar" data-entrada class="formulario__error" role="alert">
            {{ errorGuardar }}
          </p>

          <ion-input
            v-model="formulario.titulo"
            data-entrada
            label="Título"
            label-placement="stacked"
            fill="outline"
            placeholder="Título de la nota"
            :maxlength="LARGO_MAXIMO_TITULO"
            :required="true"
            :disabled="guardando"
            :class="{ 'ion-invalid ion-touched': errores.titulo }"
            :error-text="errores.titulo"
          />

          <ion-select
            v-model="formulario.categoria"
            data-entrada
            label="Categoría"
            label-placement="stacked"
            fill="outline"
            interface="popover"
            cancel-text="Cancelar"
            :disabled="guardando"
          >
            <ion-select-option v-for="valor in KNOWLEDGE_CATEGORIES" :key="valor" :value="valor">
              {{ KNOWLEDGE_CATEGORY_LABELS[valor] }}
            </ion-select-option>
          </ion-select>

          <ion-textarea
            v-model="formulario.contenido"
            data-entrada
            label="Contenido"
            label-placement="stacked"
            fill="outline"
            placeholder="Escribe aquí el contenido…"
            :auto-grow="true"
            :rows="10"
            :disabled="guardando"
          />

          <ion-input
            v-model="formulario.etiquetas"
            data-entrada
            label="Etiquetas"
            label-placement="stacked"
            fill="outline"
            placeholder="docker, cli, linux"
            helper-text="Separadas por comas. Se guardan en minúsculas."
            autocapitalize="off"
            :disabled="guardando"
            :class="{ 'ion-invalid ion-touched': errores.etiquetas }"
            :error-text="errores.etiquetas"
          />

          <div data-entrada class="formulario__acciones">
            <button type="submit" class="conocimiento__boton" :disabled="guardando">
              {{ guardando ? "Guardando…" : editando ? "Guardar cambios" : "Crear nota" }}
            </button>
            <button
              type="button"
              class="conocimiento__boton conocimiento__boton--sutil"
              :disabled="guardando"
              @click="cancelar"
            >
              Cancelar
            </button>
          </div>
        </form>
      </div>
    </ion-content>
  </ion-page>
</template>

<style scoped>
.formulario__cabecera {
  margin-bottom: 18px;
}

.formulario {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.formulario ion-input,
.formulario ion-select,
.formulario ion-textarea {
  --border-color: var(--linea);
  --highlight-color-focused: var(--notas);
  min-height: var(--tactil-min);
}

.formulario__error {
  margin: 0;
  padding: 12px 14px;
  border: 1px solid var(--alerta);
  border-radius: 12px;
  background: color-mix(in srgb, var(--alerta) 12%, transparent);
  line-height: 1.4;
}

.formulario__acciones {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
</style>
