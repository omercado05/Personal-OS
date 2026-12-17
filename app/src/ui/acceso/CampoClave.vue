<script setup lang="ts">
/**
 * Campo de clave con botón para mostrarla. No se usa `ion-input-password-toggle` porque
 * su etiqueta accesible viene fija en inglés («Show password»).
 */
import { IonButton, IonIcon, IonInput } from "@ionic/vue";
import { eyeOffOutline, eyeOutline } from "ionicons/icons";
import { ref } from "vue";

defineProps<{
  label: string;
  autocomplete: "current-password" | "new-password";
  disabled?: boolean;
}>();

const valor = defineModel<string>({ required: true });
const visible = ref(false);
</script>

<template>
  <ion-input
    v-model="valor"
    :label="label"
    label-placement="stacked"
    fill="outline"
    :type="visible ? 'text' : 'password'"
    :autocomplete="autocomplete"
    autocapitalize="off"
    :required="true"
    :disabled="disabled"
  >
    <ion-button
      slot="end"
      fill="clear"
      :aria-label="visible ? 'Ocultar clave' : 'Mostrar clave'"
      :aria-pressed="visible ? 'true' : 'false'"
      @click="visible = !visible"
    >
      <ion-icon slot="icon-only" :icon="visible ? eyeOffOutline : eyeOutline" aria-hidden="true" />
    </ion-button>
  </ion-input>
</template>
