<script setup lang="ts">
/**
 * Formulario de proyecto. La misma pantalla sirve para «nuevo» (`/proyectos/nuevo`) y para
 * editar (`/proyectos/:id/editar`): si la ruta trae `id`, primero carga el proyecto.
 */
import { IonContent, IonIcon, IonInput, IonPage, IonTextarea } from "@ionic/vue";
import { chevronBackOutline } from "ionicons/icons";
import { computed, onMounted, reactive, ref } from "vue";
import { useRoute, useRouter } from "vue-router";

import {
  aEntradaProyecto,
  desdeProyecto,
  validarProyecto,
  type CampoProyecto,
} from "../../aplicacion/proyectos/formulario";
import {
  esNoEncontrado,
  esSinConexion,
  mensajeDeCarga,
} from "../../aplicacion/proyectos/presentacion";
import { usarDependencias } from "../../dependencias";
import { PROJECT_STATUS_LABELS, PROJECT_STATUSES } from "../../dominio/constantes";
import { usarAvisoCambio } from "../../ui/shell/cambios-paneles";
import AvisoProyectos from "./AvisoProyectos.vue";
import "./proyectos.css";

const { proyectos: puerto } = usarDependencias();
const avisarCambio = usarAvisoCambio();
const route = useRoute();
const router = useRouter();

const id = typeof route.params.id === "string" ? route.params.id : null;
const editando = id !== null;

const formulario = reactive(desdeProyecto());
const errores = ref<Partial<Record<CampoProyecto, string>>>({});
const errorGeneral = ref<string | null>(null);
const guardando = ref(false);

const cargando = ref(editando);
const errorCarga = ref<string | null>(null);
const noExiste = ref(false);

const volverA = computed(() => (id ? `/proyectos/${id}` : "/proyectos"));

async function cargar(): Promise<void> {
  if (!id) return;
  cargando.value = true;
  errorCarga.value = null;
  try {
    Object.assign(formulario, desdeProyecto(await puerto.obtener(id)));
  } catch (e) {
    if (esNoEncontrado(e)) noExiste.value = true;
    else errorCarga.value = mensajeDeCarga(e, "el proyecto");
  } finally {
    cargando.value = false;
  }
}

onMounted(cargar);

/** Al corregir un campo se quita su error, sin esperar a volver a guardar. */
function limpiarError(campo: CampoProyecto): void {
  if (!errores.value[campo]) return;
  const { [campo]: _quitado, ...resto } = errores.value;
  errores.value = resto;
}

async function guardar(): Promise<void> {
  if (guardando.value) return;
  errores.value = validarProyecto(formulario);
  errorGeneral.value = null;
  if (Object.keys(errores.value).length > 0) {
    errorGeneral.value = "Revisa los campos marcados.";
    return;
  }
  guardando.value = true;
  try {
    const entrada = aEntradaProyecto(formulario);
    const guardado = id ? await puerto.actualizar(id, entrada) : await puerto.crear(entrada);
    avisarCambio();
    // `replace`: «atrás» desde el detalle no debe volver a abrir el formulario ya enviado.
    await router.replace(`/proyectos/${guardado.id}`);
  } catch (e) {
    errorGeneral.value = esSinConexion(e)
      ? "No hay conexión, así que no se guardó. Revisa tu internet e inténtalo de nuevo."
      : "No se pudo guardar el proyecto. Revisa los datos e inténtalo de nuevo.";
  } finally {
    guardando.value = false;
  }
}

function cancelar(): void {
  void router.replace(volverA.value);
}
</script>

<template>
  <ion-page>
    <ion-content>
      <div class="pry">
        <router-link data-entrada class="pry__volver" :to="volverA">
          <ion-icon :icon="chevronBackOutline" aria-hidden="true" />
          {{ editando ? "Volver al proyecto" : "Proyectos" }}
        </router-link>
        <h1 data-entrada class="pry__titulo">
          {{ editando ? "Editar proyecto" : "Nuevo proyecto" }}
        </h1>

        <div v-if="cargando" aria-busy="true">
          <p class="pry__oculto" role="status">Cargando proyecto…</p>
          <div class="pry__hueco" aria-hidden="true" />
        </div>

        <aviso-proyectos
          v-else-if="noExiste"
          titulo="Este proyecto ya no existe."
          texto="Puede que lo hayas borrado desde otro dispositivo."
        >
          <router-link class="pry__boton" to="/proyectos">Ver proyectos</router-link>
        </aviso-proyectos>

        <aviso-proyectos v-else-if="errorCarga" :titulo="errorCarga" error>
          <button type="button" class="pry__boton" @click="cargar">Reintentar</button>
        </aviso-proyectos>

        <form v-else data-entrada class="frm" novalidate @submit.prevent="guardar">
          <p v-if="errorGeneral" class="frm__error" role="alert">{{ errorGeneral }}</p>

          <ion-input
            v-model="formulario.name"
            label="Nombre"
            label-placement="stacked"
            fill="outline"
            placeholder="Por ejemplo: Personal OS"
            :maxlength="255"
            :required="true"
            :disabled="guardando"
            :class="{ 'ion-invalid ion-touched': errores.name }"
            :error-text="errores.name"
            @ion-input="limpiarError('name')"
          />

          <fieldset class="frm__grupo">
            <legend>Estado</legend>
            <!-- Botones con aria-pressed (y no role="radio") para no prometer la navegación
                 con flechas de un radiogroup; cada chip es alcanzable con Tab. -->
            <div class="pry__chips pry__chips--envuelve">
              <button
                v-for="valor in PROJECT_STATUSES"
                :key="valor"
                type="button"
                class="pry__chip"
                :data-estado="valor"
                :aria-pressed="formulario.status === valor"
                :disabled="guardando"
                @click="formulario.status = valor"
              >
                {{ PROJECT_STATUS_LABELS[valor] }}
              </button>
            </div>
          </fieldset>

          <ion-input
            v-model="formulario.technologies"
            label="Tecnologías"
            label-placement="stacked"
            fill="outline"
            placeholder="vue, ionic, supabase"
            helper-text="Separadas por comas. Se guardan en minúsculas."
            autocapitalize="off"
            :disabled="guardando"
          />

          <ion-input
            v-model="formulario.url"
            label="URL (opcional)"
            label-placement="stacked"
            fill="outline"
            type="url"
            inputmode="url"
            autocapitalize="off"
            placeholder="https://…"
            :disabled="guardando"
            :class="{ 'ion-invalid ion-touched': errores.url }"
            :error-text="errores.url"
            @ion-input="limpiarError('url')"
          />

          <ion-input
            v-model="formulario.repositoryUrl"
            label="Repositorio (opcional)"
            label-placement="stacked"
            fill="outline"
            type="url"
            inputmode="url"
            autocapitalize="off"
            placeholder="https://github.com/…"
            :disabled="guardando"
            :class="{ 'ion-invalid ion-touched': errores.repositoryUrl }"
            :error-text="errores.repositoryUrl"
            @ion-input="limpiarError('repositoryUrl')"
          />

          <ion-textarea
            v-model="formulario.description"
            label="Descripción (opcional)"
            label-placement="stacked"
            fill="outline"
            placeholder="¿De qué trata y en qué punto está?"
            :auto-grow="true"
            :rows="4"
            :disabled="guardando"
          />

          <div class="frm__acciones">
            <button type="submit" class="pry__boton" :disabled="guardando">
              {{ guardando ? "Guardando…" : editando ? "Guardar cambios" : "Crear proyecto" }}
            </button>
            <button
              type="button"
              class="pry__boton pry__boton--fantasma"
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
.frm {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-top: 18px;
}

.frm ion-input,
.frm ion-textarea {
  --border-color: var(--linea);
  --highlight-color-focused: var(--proyectos);
}

.frm__error {
  margin: 0;
  padding: 12px 14px;
  border: 1px solid color-mix(in srgb, var(--alerta) 60%, transparent);
  border-radius: 14px;
  color: var(--alerta);
}

.frm__grupo {
  margin: 0;
  padding: 0;
  border: 0;
}

.frm__grupo legend {
  margin-bottom: 8px;
  color: var(--texto);
  font-size: 14px;
}

.frm__acciones {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
</style>
