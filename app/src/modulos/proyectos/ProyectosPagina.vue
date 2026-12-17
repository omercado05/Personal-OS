<script setup lang="ts">
// Esqueleto: la Tarea correspondiente lo reemplaza por la pantalla real del módulo.
import { IonContent, IonPage } from "@ionic/vue";
</script>

<template>
  <ion-page>
    <ion-content class="ion-padding">
      <h1 data-entrada>Proyectos</h1>
      <p data-entrada class="esqueleto">Aquí llegará la lista de proyectos.</p>
    </ion-content>
  </ion-page>
</template>

<style scoped>
.esqueleto {
  color: var(--tenue);
}
</style>
