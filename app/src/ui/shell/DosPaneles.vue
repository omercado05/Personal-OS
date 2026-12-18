<script setup lang="ts">
/**
 * Diseño de lista y detalle de un módulo (ver `dos-paneles.ts`). En pantallas anchas la
 * lista va a la izquierda con su propio scroll y la pantalla de la ruta a la derecha; en la
 * ruta de la lista, el panel derecho invita a elegir un elemento. En pantallas angostas
 * solo se pinta la pantalla de la ruta, como si el diseño no existiera.
 */
import { computed } from "vue";
import { useRoute } from "vue-router";

import { useAnchoAmplio } from "./ancho";
import { proveerCambios } from "./cambios-paneles";

defineProps<{
  /** Color del módulo, para marcar el elemento abierto en la lista. */
  color?: string;
}>();

const route = useRoute();
const amplio = useAnchoAmplio();
proveerCambios();

/** En `/<id>` (la hija `""`) la ruta normalizada de la hija es la misma que la del diseño. */
const enLista = computed(() => {
  const { matched } = route;
  return matched.length > 1 && matched[matched.length - 1]?.path === matched[0]?.path;
});
</script>

<template>
  <div class="dos-paneles" :style="color ? { '--panel-acento': color } : undefined">
    <template v-if="amplio">
      <div class="dos-paneles__lista">
        <router-view name="lista" />
      </div>
      <div class="dos-paneles__detalle">
        <div v-if="enLista" class="dos-paneles__vacio">
          <p data-entrada>Elige un elemento de la lista para verlo aquí.</p>
        </div>
        <!-- Clave por path: de un detalle a otro la pantalla se monta de nuevo y carga el suyo. -->
        <router-view v-else v-slot="{ Component, route: ruta }">
          <component :is="Component" :key="ruta.path" />
        </router-view>
      </div>
    </template>
    <router-view v-else />
  </div>
</template>

<style scoped>
.dos-paneles {
  position: absolute;
  inset: 0;
  display: flex;
}

/* Cada panel es el contenedor posicionado de su `ion-page` (absoluta), y su `ion-content`
   hace el scroll propio. */
.dos-paneles__lista,
.dos-paneles__detalle {
  position: relative;
  min-width: 0;
  height: 100%;
}

.dos-paneles__lista {
  flex: 0 0 clamp(360px, 32vw, 420px);
  border-right: 1px solid var(--linea);
}

.dos-paneles__detalle {
  flex: 1 1 auto;
}

.dos-paneles__vacio {
  display: grid;
  place-items: center;
  height: 100%;
  padding: 24px;
  color: var(--tenue);
  text-align: center;
}

/* El elemento abierto: `router-link` le pone `aria-current="page"`. */
.dos-paneles__lista :deep(a[aria-current="page"]) {
  border-radius: 12px;
  background: color-mix(in srgb, var(--panel-acento, var(--texto)) 16%, transparent);
  box-shadow: inset 3px 0 0 var(--panel-acento, var(--texto));
}
</style>
