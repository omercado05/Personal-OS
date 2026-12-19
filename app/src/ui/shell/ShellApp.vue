<script setup lang="ts">
/**
 * Shell de la app: fondo estelar, navegación (barra inferior o columna lateral según el
 * ancho) y la vista con la transición «portal».
 *
 * No usa `ion-tabs` ni `ion-router-outlet`: `TransicionPortal` necesita un `router-view`
 * normal para hacer la onda y la entrada escalonada. Las páginas siguen siendo `IonPage`
 * (un `div.ion-page` posicionado sobre la vista) y el «atrás» lo maneja el router de Ionic.
 * Lo que se pierde son los hooks `onIonViewWillEnter`/`DidEnter`: las páginas usan los de Vue.
 */
import { computed } from "vue";
import { useRoute, type RouteLocationNormalizedLoaded } from "vue-router";

import { MODULOS } from "../../modulos/registro";
import FondoEstelar from "../animacion/FondoEstelar.vue";
import TransicionPortal from "../animacion/TransicionPortal.vue";
import { useAnchoAmplio } from "./ancho";
import BarraInferior from "./BarraInferior.vue";
import ColumnaLateral from "./ColumnaLateral.vue";
import { DESTINO_HOY, destinoDeModulo, destinoDeRuta } from "./destinos";
import { claveDeVista } from "./dos-paneles";
import { useModulosFijados } from "./modulos-fijados";
import { origenPortal } from "./origen-portal";

const route = useRoute();
const amplio = useAnchoAmplio();
const { ids: fijados } = useModulosFijados();

/** En acceso (login y recuperación) no hay navegación de la app. */
const publica = computed(() => route.meta.publica === true);
const destino = computed(() => destinoDeRuta(route.path, MODULOS));

const todos = computed(() => MODULOS.map(destinoDeModulo));
const destinosFijados = computed(() =>
  fijados.value.flatMap((id) => todos.value.filter((d) => d.id === id)),
);
/** La onda toma el color del destino (la ruta ya cambió cuando sale la vista anterior). */
const colorPortal = computed(() => destino.value?.color ?? DESTINO_HOY.color);
/** En pantallas anchas cambiar solo el panel derecho de un módulo no es «otra vista». */
const claveRuta = (ruta: RouteLocationNormalizedLoaded) => claveDeVista(ruta, amplio.value);
</script>

<template>
  <div class="shell" :class="{ 'shell--amplio': amplio && !publica }">
    <FondoEstelar />
    <ColumnaLateral v-if="amplio && !publica" :modulos="todos" :activo="destino?.id ?? null" />
    <div class="shell__vista">
      <TransicionPortal :color="colorPortal" :origen="origenPortal" :clave-ruta="claveRuta" />
    </div>
    <BarraInferior
      v-if="!amplio && !publica"
      :fijados="destinosFijados"
      :activo="destino?.id ?? null"
    />
  </div>
</template>

<style scoped>
.shell {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.shell--amplio {
  flex-direction: row;
}

.shell__vista {
  position: relative;
  z-index: 1;
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
  /* Android 15+ dibuja la app detrás de la barra de estado. Va como margen porque las
     páginas son absolutas y no respetan el relleno de su contenedor. Capacitor publica
     `--safe-area-inset-*`; en la web queda `env()`. */
  margin-top: var(--safe-area-inset-top, env(safe-area-inset-top, 0px));
}
</style>

<style>
/* El fondo estelar es `position: fixed` detrás de todo: el contenido de las páginas debe
   dejarlo ver. */
.shell ion-content {
  --background: transparent;
}
</style>
