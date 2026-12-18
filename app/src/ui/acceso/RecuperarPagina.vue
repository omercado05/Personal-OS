<script setup lang="ts">
import { IonButton, IonContent, IonInput, IonPage } from "@ionic/vue";
import { computed, onBeforeUnmount, reactive, ref, watch } from "vue";
import { useRouter } from "vue-router";

import { FlujoRecuperacion, LARGO_MINIMO_CLAVE } from "../../aplicacion/acceso/recuperar-clave";
import CampoClave from "./CampoClave.vue";
import { usarAuth } from "./claves";
import { RUTA_INICIO } from "./guardia";
import "./acceso.css";

const router = useRouter();
// reactive() hace que los cambios de estado de la clase se vean en la plantilla.
const flujo = reactive(new FlujoRecuperacion(usarAuth()));

const email = ref("");
const codigo = ref("");
const clave = ref("");
const repetir = ref("");

const textos = computed(() => {
  switch (flujo.paso) {
    case "correo":
      return {
        titulo: "Recuperar clave",
        texto: "Escribe tu correo y te enviaremos un código de 6 dígitos.",
      };
    case "codigo":
      return {
        titulo: "Revisa tu correo",
        texto: `Enviamos un código a ${flujo.email}. Puede tardar un minuto; mira también en correo no deseado.`,
      };
    case "clave":
      return {
        titulo: "Clave nueva",
        texto: `Elige una clave de al menos ${LARGO_MINIMO_CLAVE} caracteres.`,
      };
    default:
      return { titulo: "Listo", texto: "Tu clave quedó guardada. Entrando…" };
  }
});

const textoReenviar = computed(() =>
  flujo.reenviarEn > 0 ? `Reenviar código (${flujo.reenviarEn} s)` : "Reenviar código",
);

// Al terminar, la sesión ya está abierta (la abrió el código): se entra directo.
watch(
  () => flujo.paso,
  (paso) => {
    if (paso === "listo") {
      clave.value = "";
      repetir.value = "";
      void router.replace(RUTA_INICIO);
    }
  },
);

onBeforeUnmount(() => flujo.destruir());
</script>

<template>
  <ion-page class="acceso">
    <ion-content :fullscreen="true">
      <main class="acceso__centro">
        <section class="acceso__panel" aria-labelledby="titulo-recuperar">
          <p class="acceso__marca">Personal OS</p>
          <h1 id="titulo-recuperar" class="acceso__titulo">{{ textos.titulo }}</h1>
          <p class="acceso__texto">{{ textos.texto }}</p>

          <p v-if="flujo.error" class="acceso__error" role="alert">{{ flujo.error }}</p>
          <p v-if="flujo.aviso" class="acceso__aviso" role="status">{{ flujo.aviso }}</p>

          <form
            v-if="flujo.paso === 'correo'"
            class="acceso__form"
            novalidate
            @submit.prevent="flujo.enviar(email)"
          >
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
              :disabled="flujo.ocupado"
            />
            <ion-button type="submit" expand="block" :disabled="flujo.ocupado">
              Enviar código
            </ion-button>
          </form>

          <form
            v-else-if="flujo.paso === 'codigo'"
            class="acceso__form"
            novalidate
            @submit.prevent="flujo.verificar(codigo)"
          >
            <ion-input
              v-model="codigo"
              label="Código de 6 dígitos"
              label-placement="stacked"
              fill="outline"
              type="text"
              inputmode="numeric"
              autocomplete="one-time-code"
              :maxlength="7"
              :required="true"
              :disabled="flujo.ocupado"
            />
            <ion-button type="submit" expand="block" :disabled="flujo.ocupado">
              Verificar
            </ion-button>
            <ion-button
              fill="clear"
              :disabled="flujo.ocupado || flujo.reenviarEn > 0"
              @click="flujo.reenviar()"
            >
              {{ textoReenviar }}
            </ion-button>
          </form>

          <form
            v-else-if="flujo.paso === 'clave'"
            class="acceso__form"
            novalidate
            @submit.prevent="flujo.guardar(clave, repetir)"
          >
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
            <ion-button type="submit" expand="block" :disabled="flujo.ocupado">
              Guardar y entrar
            </ion-button>
          </form>

          <div v-if="flujo.paso !== 'listo'" class="acceso__acciones">
            <ion-button fill="clear" router-link="/acceso" router-direction="back">
              Volver a iniciar sesión
            </ion-button>
          </div>
        </section>
      </main>
    </ion-content>
  </ion-page>
</template>
