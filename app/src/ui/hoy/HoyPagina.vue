<script setup lang="ts">
// «Hoy» provisional: la Tarea 11 lo reemplaza por el núcleo HUD, las tarjetas y la actividad.
import { IonContent, IonPage } from "@ionic/vue";

const fecha = new Intl.DateTimeFormat("es", {
  weekday: "long",
  day: "numeric",
  month: "long",
}).format(new Date());
</script>

<template>
  <ion-page>
    <ion-content class="ion-padding">
      <p data-entrada class="hoy__fecha">{{ fecha }}</p>
      <h1 data-entrada class="hoy__titulo">Hoy</h1>
      <p data-entrada class="hoy__texto">Aquí llegarán tus anillos y lo pendiente del día.</p>
    </ion-content>
  </ion-page>
</template>

<style scoped>
.hoy__fecha {
  margin: 8px 0 0;
  color: var(--tenue);
  font-size: 12px;
}

.hoy__fecha::first-letter {
  text-transform: uppercase;
}

.hoy__titulo {
  margin: 2px 0 8px;
  font-size: 30px;
  font-weight: 600;
}

.hoy__texto {
  color: var(--tenue);
}
</style>
