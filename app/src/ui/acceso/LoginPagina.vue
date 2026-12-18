<script setup lang="ts">
import { IonButton, IonContent, IonInput, IonPage } from "@ionic/vue";
import { computed, ref } from "vue";
import { useRoute, useRouter } from "vue-router";

import { AVISO_SESION_EXPIRADA, mensajeDeError } from "../../aplicacion/acceso/errores";
import CampoClave from "./CampoClave.vue";
import { usarAuth } from "./claves";
import { destinoTrasAcceso, MOTIVO_EXPIRADA } from "./guardia";
import "./acceso.css";

const auth = usarAuth();
const route = useRoute();
const router = useRouter();

const email = ref("");
const clave = ref("");
const error = ref<string | null>(null);
const ocupado = ref(false);

const expirada = computed(() => route.query.motivo === MOTIVO_EXPIRADA && !error.value);

async function entrar(): Promise<void> {
  if (ocupado.value) return;
  const correo = email.value.trim();
  if (!correo || !clave.value) {
    error.value = "Escribe tu correo y tu clave.";
    return;
  }
  ocupado.value = true;
  error.value = null;
  try {
    await auth.iniciarSesion(correo, clave.value);
    clave.value = "";
    await router.replace(destinoTrasAcceso(route.query.volver));
  } catch (e) {
    error.value = mensajeDeError(e);
  } finally {
    ocupado.value = false;
  }
}
</script>

<template>
  <ion-page class="acceso">
    <ion-content :fullscreen="true">
      <main class="acceso__centro">
        <section class="acceso__panel" aria-labelledby="titulo-login">
          <p class="acceso__marca">Personal OS</p>
          <h1 id="titulo-login" class="acceso__titulo">Iniciar sesión</h1>
          <p class="acceso__texto">Entra con tu correo y tu clave.</p>

          <form class="acceso__form" novalidate @submit.prevent="entrar">
            <p v-if="expirada" class="acceso__aviso" role="status">{{ AVISO_SESION_EXPIRADA }}</p>
            <p v-if="error" class="acceso__error" role="alert">{{ error }}</p>

            <ion-input
              v-model="email"
              label="Correo"
              label-placement="stacked"
              fill="outline"
              type="email"
              inputmode="email"
              autocomplete="email"
              autocapitalize="off"
              :required="true"
              :disabled="ocupado"
            />
            <campo-clave
              v-model="clave"
              label="Clave"
              autocomplete="current-password"
              :disabled="ocupado"
            />

            <ion-button type="submit" expand="block" :disabled="ocupado">
              {{ ocupado ? "Entrando…" : "Iniciar sesión" }}
            </ion-button>
          </form>

          <div class="acceso__acciones">
            <ion-button fill="clear" router-link="/acceso/recuperar" router-direction="forward">
              ¿Olvidaste tu clave?
            </ion-button>
          </div>
        </section>
      </main>
    </ion-content>
  </ion-page>
</template>
