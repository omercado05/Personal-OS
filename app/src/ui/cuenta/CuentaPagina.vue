<script setup lang="ts">
/**
 * Cuenta: el correo de la sesión, «Cambiar clave», la preferencia de animaciones y
 * «Cerrar sesión».
 *
 * «Cambiar clave» reutiliza el paso «clave» de `FlujoRecuperacion` (mismas reglas y
 * mensajes que en la recuperación), pero con la sesión ya abierta: no hace falta código.
 */
import { IonButton, IonContent, IonPage } from "@ionic/vue";
import { computed, onBeforeUnmount, onMounted, reactive, ref } from "vue";
import { useRouter } from "vue-router";

import { mensajeDeError } from "../../aplicacion/acceso/errores";
import { FlujoRecuperacion, LARGO_MINIMO_CLAVE } from "../../aplicacion/acceso/recuperar-clave";
import { usarDependencias } from "../../dependencias";
import CampoClave from "../acceso/CampoClave.vue";
import { RUTA_ACCESO, rutaAccesoExpirada } from "../acceso/guardia";
import {
  detectarPlataforma,
  NIVELES_ANIMACION,
  nivelPorDefecto,
  useAnimaciones,
  type NivelAnimacion,
} from "../animacion/preferencia";

const { auth, bloqueo } = usarDependencias();
const router = useRouter();
const { nivel, elegido, elegir } = useAnimaciones();

// --- Correo --------------------------------------------------------------------------------

const correo = ref<string | null>(null);
const cargandoCorreo = ref(true);

onMounted(async () => {
  try {
    correo.value = (await auth.usuarioActual())?.email ?? null;
  } catch {
    // Sin correo la pantalla sigue sirviendo para cerrar sesión o ajustar animaciones.
  } finally {
    cargandoCorreo.value = false;
  }
});

// --- Huella --------------------------------------------------------------------------------

/** Solo se ofrece en teléfonos con una huella registrada. */
const hayHuella = ref(false);
const conHuella = ref(false);

onMounted(async () => {
  hayHuella.value = await bloqueo.disponible();
  conHuella.value = await bloqueo.activado();
});

async function alternarHuella(evento: Event): Promise<void> {
  const casilla = evento.target as HTMLInputElement;
  if (await bloqueo.cambiar(casilla.checked)) conHuella.value = casilla.checked;
  else casilla.checked = conHuella.value;
}

// --- Cambiar clave -------------------------------------------------------------------------

/** Se crea al abrir el formulario, ya en el paso «clave» (la sesión es la actual). */
const flujo = ref<FlujoRecuperacion | null>(null);
const clave = ref("");
const repetir = ref("");
const claveCambiada = ref(false);

function abrirCambio(): void {
  flujo.value?.destruir();
  const nuevo = reactive(new FlujoRecuperacion(auth)) as FlujoRecuperacion;
  nuevo.paso = "clave";
  flujo.value = nuevo;
  clave.value = "";
  repetir.value = "";
  claveCambiada.value = false;
}

function cerrarCambio(): void {
  flujo.value?.destruir();
  flujo.value = null;
  clave.value = "";
  repetir.value = "";
}

async function guardarClave(): Promise<void> {
  const actual = flujo.value;
  if (!actual || actual.ocupado) return;
  await actual.guardar(clave.value, repetir.value);
  if (actual.paso === "listo") {
    cerrarCambio();
    claveCambiada.value = true;
  } else if (actual.paso === "codigo") {
    // El flujo pasa a «codigo» cuando Supabase ya no reconoce la sesión. Aquí no hay
    // código que pedir: se cierra lo que quede y se entra de nuevo (foco de revisión 1).
    cerrarCambio();
    await auth.cerrarSesion().catch(() => {});
    await router.replace(rutaAccesoExpirada("/cuenta"));
  }
}

// --- Animaciones ---------------------------------------------------------------------------

const OPCIONES: Record<NivelAnimacion, { nombre: string; detalle: string }> = {
  completas: { nombre: "Completas", detalle: "Portal entre pantallas, estrellas y destellos." },
  suaves: { nombre: "Suaves", detalle: "Las mismas transiciones, más cortas y sin desenfoque." },
  minimas: { nombre: "Mínimas", detalle: "Solo fundidos breves. Ahorra batería." },
};

const porDefecto = nivelPorDefecto(detectarPlataforma(), false);
const marcado = computed<NivelAnimacion>(() => elegido.value ?? porDefecto);
/** El sistema pide reducir el movimiento: gana sobre lo elegido (ver `preferencia.ts`). */
const forzadoPorSistema = computed(() => nivel.value === "minimas" && marcado.value !== "minimas");

// --- Cerrar sesión -------------------------------------------------------------------------

const cerrando = ref(false);
const errorCerrar = ref<string | null>(null);

async function cerrarSesion(): Promise<void> {
  cerrando.value = true;
  errorCerrar.value = null;
  try {
    await auth.cerrarSesion();
    await router.replace(RUTA_ACCESO);
  } catch (error) {
    errorCerrar.value = mensajeDeError(error);
  } finally {
    cerrando.value = false;
  }
}

onBeforeUnmount(() => flujo.value?.destruir());
</script>

<template>
  <ion-page>
    <ion-content class="ion-padding">
      <h1 data-entrada class="cuenta__titulo">Cuenta</h1>

      <section data-entrada class="cuenta__bloque" aria-labelledby="cuenta-sesion">
        <h2 id="cuenta-sesion" class="cuenta__subtitulo">Sesión</h2>
        <p class="cuenta__etiqueta">Correo</p>
        <p class="cuenta__correo">
          <template v-if="cargandoCorreo">Cargando…</template>
          <template v-else>{{ correo ?? "No pudimos leer el correo." }}</template>
        </p>

        <p v-if="claveCambiada" class="cuenta__aviso" role="status">Tu clave quedó cambiada.</p>

        <ion-button
          v-if="!flujo"
          fill="outline"
          class="cuenta__accion"
          :disabled="cerrando"
          @click="abrirCambio"
        >
          Cambiar clave
        </ion-button>

        <form v-else class="cuenta__form" novalidate @submit.prevent="guardarClave">
          <p class="cuenta__ayuda">
            Elige una clave de al menos {{ LARGO_MINIMO_CLAVE }} caracteres.
          </p>
          <p v-if="flujo.error" class="cuenta__error" role="alert">{{ flujo.error }}</p>
          <campo-clave
            v-model="clave"
            label="Clave nueva"
            autocomplete="new-password"
            :disabled="flujo.ocupado"
          />
          <campo-clave
            v-model="repetir"
            label="Repetir clave"
            autocomplete="new-password"
            :disabled="flujo.ocupado"
          />
          <div class="cuenta__botones">
            <ion-button type="submit" :disabled="flujo.ocupado">
              {{ flujo.ocupado ? "Guardando…" : "Guardar clave" }}
            </ion-button>
            <ion-button fill="clear" :disabled="flujo.ocupado" @click="cerrarCambio">
              Cancelar
            </ion-button>
          </div>
        </form>
      </section>

      <section v-if="hayHuella" class="cuenta__bloque" aria-labelledby="cuenta-huella">
        <h2 id="cuenta-huella" class="cuenta__subtitulo">Huella</h2>
        <label class="cuenta__opcion" :class="{ 'cuenta__opcion--activa': conHuella }">
          <input type="checkbox" :checked="conHuella" @change="alternarHuella" />
          <span>
            <b>Entrar con huella</b>
            <small>Se pide al abrir la app. Tu clave sigue sirviendo si el sensor falla.</small>
          </span>
        </label>
      </section>

      <section data-entrada class="cuenta__bloque">
        <fieldset class="cuenta__grupo">
          <legend class="cuenta__subtitulo">Animaciones</legend>
          <p v-if="forzadoPorSistema" class="cuenta__ayuda">
            Tu dispositivo pide reducir el movimiento, así que por ahora se usan las mínimas. Lo que
            elijas aquí se aplicará cuando lo desactives.
          </p>
          <label
            v-for="n in NIVELES_ANIMACION"
            :key="n"
            class="cuenta__opcion"
            :class="{ 'cuenta__opcion--activa': marcado === n }"
          >
            <input
              type="radio"
              name="animaciones"
              :value="n"
              :checked="marcado === n"
              @change="elegir(n)"
            />
            <span>
              <b>{{ OPCIONES[n].nombre }}</b>
              <small>{{ OPCIONES[n].detalle }}</small>
            </span>
          </label>
        </fieldset>
      </section>

      <section data-entrada class="cuenta__bloque cuenta__bloque--salir">
        <p v-if="errorCerrar" class="cuenta__error" role="alert">{{ errorCerrar }}</p>
        <ion-button
          color="danger"
          fill="outline"
          class="cuenta__accion"
          :disabled="cerrando"
          @click="cerrarSesion"
        >
          {{ cerrando ? "Cerrando sesión…" : "Cerrar sesión" }}
        </ion-button>
      </section>
    </ion-content>
  </ion-page>
</template>

<style scoped>
.cuenta__titulo {
  margin: 8px 0 16px;
  font-size: 28px;
  font-weight: 600;
}

.cuenta__bloque {
  max-width: 560px;
  margin-bottom: 14px;
  padding: 18px;
  border: 1px solid var(--linea);
  border-radius: 20px;
  background: linear-gradient(160deg, rgba(255, 255, 255, 0.05), rgba(255, 255, 255, 0.01));
}

.cuenta__bloque--salir {
  border: 0;
  padding: 4px 0;
  background: none;
}

.cuenta__subtitulo {
  margin: 0 0 12px;
  padding: 0;
  font-family: var(--fuente-titulo);
  font-size: 16px;
  font-weight: 600;
}

.cuenta__etiqueta {
  margin: 0;
  color: var(--tenue);
  font-size: 12px;
}

.cuenta__correo {
  margin: 2px 0 16px;
  font-size: 15px;
  overflow-wrap: anywhere;
}

.cuenta__accion {
  min-height: var(--tactil-min);
  margin: 0;
}

.cuenta__form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.cuenta__form ion-input {
  --border-color: var(--linea);
  --highlight-color-focused: var(--notas);
  min-height: var(--tactil-min);
}

.cuenta__botones {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.cuenta__botones ion-button {
  min-height: var(--tactil-min);
  margin: 0;
}

.cuenta__ayuda {
  margin: 0 0 12px;
  color: var(--tenue);
  font-size: 13px;
  line-height: 1.45;
}

.cuenta__form .cuenta__ayuda {
  margin: 0;
}

.cuenta__aviso,
.cuenta__error {
  margin: 0 0 14px;
  padding: 12px 14px;
  border-radius: 12px;
  line-height: 1.4;
}

.cuenta__aviso {
  border: 1px solid var(--proyectos);
  background: color-mix(in srgb, var(--proyectos) 12%, transparent);
}

.cuenta__error {
  border: 1px solid var(--alerta);
  background: color-mix(in srgb, var(--alerta) 12%, transparent);
}

.cuenta__form .cuenta__error {
  margin: 0;
}

.cuenta__grupo {
  margin: 0;
  padding: 0;
  border: 0;
}

.cuenta__opcion {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: var(--tactil-min);
  margin-top: 8px;
  padding: 10px 14px;
  border: 1px solid var(--linea);
  border-radius: 14px;
  cursor: pointer;
  transition:
    border-color 0.2s,
    background-color 0.2s;
}

.cuenta__opcion--activa {
  border-color: var(--notas);
  background: color-mix(in srgb, var(--notas) 12%, transparent);
}

.cuenta__opcion:focus-within {
  outline: 2px solid var(--notas);
  outline-offset: 2px;
}

.cuenta__opcion input {
  flex: none;
  width: 18px;
  height: 18px;
  margin: 0;
  accent-color: var(--notas);
}

.cuenta__opcion b {
  display: block;
  font-size: 14px;
}

.cuenta__opcion small {
  display: block;
  color: var(--tenue);
  font-size: 12px;
}

@media (prefers-reduced-motion: reduce) {
  .cuenta__opcion {
    transition: none;
  }
}
</style>
