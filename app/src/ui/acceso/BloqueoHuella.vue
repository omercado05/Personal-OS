<script setup lang="ts">
/**
 * Pantalla que tapa la app hasta confirmar la huella. Si el sensor falla, se entra con la
 * clave de la misma cuenta sin cerrar la sesión.
 */
import { IonButton, IonIcon } from "@ionic/vue";
import { fingerPrintOutline } from "ionicons/icons";
import { onMounted, ref } from "vue";
import { useRouter } from "vue-router";

import { mensajeDeError } from "../../aplicacion/acceso/errores";
import { usarDependencias } from "../../dependencias";
import CampoClave from "./CampoClave.vue";
import { RUTA_ACCESO } from "./guardia";
import "./acceso.css";

const { auth, bloqueo } = usarDependencias();
const router = useRouter();

const conClave = ref(false);
const clave = ref("");
const error = ref<string | null>(null);
const ocupado = ref(false);

async function usarHuella(): Promise<void> {
  if (ocupado.value) return;
  ocupado.value = true;
  error.value = null;
  try {
    if (!(await bloqueo.conHuella())) error.value = "No se confirmó tu huella.";
  } finally {
    ocupado.value = false;
  }
}

async function usarClave(): Promise<void> {
  if (ocupado.value || !clave.value) return;
  ocupado.value = true;
  error.value = null;
  try {
    const correo = (await auth.usuarioActual())?.email;
    if (correo) {
      await auth.iniciarSesion(correo, clave.value);
      bloqueo.liberar();
    } else {
      await salir();
    }
  } catch (e) {
    error.value = mensajeDeError(e);
  } finally {
    clave.value = "";
    ocupado.value = false;
  }
}

async function salir(): Promise<void> {
  try {
    await auth.cerrarSesion();
    await router.replace(RUTA_ACCESO);
    bloqueo.liberar();
  } catch (e) {
    error.value = mensajeDeError(e);
  }
}

onMounted(usarHuella);
</script>

<template>
  <div class="bloqueo" role="dialog" aria-modal="true" aria-labelledby="titulo-bloqueo">
    <section class="acceso__panel">
      <p class="acceso__marca">Personal OS</p>
      <h1 id="titulo-bloqueo" class="acceso__titulo">
        {{ conClave ? "Entra con tu clave" : "Entra con tu huella" }}
      </h1>

      <form class="acceso__form" novalidate @submit.prevent="usarClave">
        <p v-if="error" class="acceso__error" role="alert">{{ error }}</p>
        <template v-if="conClave">
          <campo-clave
            v-model="clave"
            label="Clave"
            autocomplete="current-password"
            :disabled="ocupado"
          />
          <ion-button type="submit" expand="block" :disabled="ocupado">
            {{ ocupado ? "Entrando…" : "Entrar" }}
          </ion-button>
        </template>
        <ion-button v-else type="button" expand="block" :disabled="ocupado" @click="usarHuella">
          <ion-icon slot="start" :icon="fingerPrintOutline" aria-hidden="true" />
          Usar huella
        </ion-button>
      </form>

      <div class="acceso__acciones">
        <ion-button fill="clear" :disabled="ocupado" @click="conClave = !conClave">
          {{ conClave ? "Usar huella" : "Usar mi clave" }}
        </ion-button>
        <ion-button v-if="conClave" fill="clear" :disabled="ocupado" @click="salir">
          Cerrar sesión
        </ion-button>
      </div>
    </section>
  </div>
</template>

<style scoped>
.bloqueo {
  position: fixed;
  inset: 0;
  /* Por encima de los diálogos de Ionic (empiezan en 20000). */
  z-index: 100000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px 16px;
  background: var(--noche);
}
</style>
