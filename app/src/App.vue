<script setup lang="ts">
import { IonApp } from "@ionic/vue";
import { ref, watch } from "vue";

import { usarDependencias } from "./dependencias";
import BloqueoHuella from "./ui/acceso/BloqueoHuella.vue";
import ShellApp from "./ui/shell/ShellApp.vue";

const { bloqueada } = usarDependencias().bloqueo;

/**
 * Al abrir bloqueada, la app ni siquiera se monta. Si se bloquea después queda montada
 * debajo (`inert`), para no perder lo que se estuviera escribiendo.
 */
const montada = ref(false);
watch(
  bloqueada,
  (valor) => {
    if (!valor) montada.value = true;
  },
  { immediate: true },
);
</script>

<template>
  <ion-app>
    <ShellApp v-if="montada" :inert="bloqueada" />
    <BloqueoHuella v-if="bloqueada" />
  </ion-app>
</template>
