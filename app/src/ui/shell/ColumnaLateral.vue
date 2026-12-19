<script setup lang="ts">
/**
 * Columna lateral (desde 992 px): «Hoy», todos los módulos, «Buscar» y «Cuenta». El
 * destino activo lleva la franja luminosa y el brillo de su color.
 */
import { IonIcon } from "@ionic/vue";
import { computed } from "vue";
import { useRouter } from "vue-router";

import { DESTINO_BUSCAR, DESTINO_CUENTA, DESTINO_HOY, type Destino } from "./destinos";
import { marcarOrigen } from "./origen-portal";

const props = defineProps<{
  modulos: readonly Destino[];
  activo: string | null;
}>();

const router = useRouter();

/** «Buscar» y «Cuenta» llegan con la Tarea 10: hasta entonces no se muestran. */
const secundarios = computed(() =>
  [DESTINO_BUSCAR, DESTINO_CUENTA].filter((d) => router.hasRoute(d.id)),
);
const principales = computed(() => [DESTINO_HOY, ...props.modulos]);

function alTocar(evento: MouseEvent, destino: Destino, navegar: (e?: MouseEvent) => unknown): void {
  if (destino.id !== props.activo && evento.currentTarget instanceof Element) {
    marcarOrigen(evento.currentTarget);
  }
  void navegar(evento);
}
</script>

<template>
  <nav class="columna" aria-label="Navegación principal">
    <p class="columna__marca">Personal OS</p>
    <template v-for="(grupo, i) in [principales, secundarios]" :key="i">
      <ul v-if="grupo.length" class="columna__lista" :class="{ 'columna__lista--pie': i === 1 }">
        <li v-for="d in grupo" :key="d.id">
          <router-link v-slot="{ href, navigate }" :to="d.ruta" custom>
            <a
              :href="href"
              class="columna__enlace"
              :class="{ 'columna__enlace--activo': d.id === activo }"
              :style="{ '--c': d.color }"
              :aria-current="d.id === activo ? 'page' : undefined"
              @click="alTocar($event, d, navigate)"
            >
              <ion-icon :icon="d.icono" aria-hidden="true" />
              <span>{{ d.nombre }}</span>
            </a>
          </router-link>
        </li>
      </ul>
    </template>
  </nav>
</template>

<style scoped>
.columna {
  position: relative;
  z-index: 1;
  display: flex;
  flex: none;
  flex-direction: column;
  width: 240px;
  padding: calc(24px + var(--safe-area-inset-top, env(safe-area-inset-top, 0px))) 14px 20px;
  border-right: 1px solid var(--linea);
  background: rgba(7, 11, 28, 0.78);
  backdrop-filter: blur(12px);
  overflow-y: auto;
}

.columna__marca {
  margin: 0 12px 24px;
  font-family: var(--fuente-titulo);
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 0.02em;
}

.columna__lista {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.columna__lista--pie {
  margin-top: auto;
  padding-top: 16px;
  border-top: 1px solid var(--linea);
}

.columna__enlace {
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 44px;
  padding: 0 12px;
  border-radius: 12px;
  color: var(--tenue);
  font-size: 14px;
  text-decoration: none;
  transition:
    color 0.3s,
    background-color 0.3s;
}

.columna__enlace ion-icon {
  flex: none;
  font-size: 20px;
}

.columna__enlace:hover {
  color: var(--texto);
}

.columna__enlace--activo {
  color: var(--c);
  background: color-mix(in srgb, var(--c) 12%, transparent);
}

/* Franja luminosa del módulo activo, como en las tarjetas del prototipo. */
.columna__enlace--activo::before {
  content: "";
  position: absolute;
  left: 0;
  top: 10px;
  bottom: 10px;
  width: 3px;
  border-radius: 0 3px 3px 0;
  background: var(--c);
  box-shadow: 0 0 12px var(--c);
}

.columna__enlace:focus-visible {
  outline: 2px solid var(--c);
  outline-offset: 2px;
}

@media (prefers-reduced-motion: reduce) {
  .columna__enlace {
    transition: none;
  }
}
</style>
