<script setup lang="ts">
/**
 * «Más»: todos los módulos en una cuadrícula, con su color y su conteo. Mantener presionado
 * un módulo 500 ms lo fija en la barra inferior (reemplaza al último fijado).
 *
 * El menú contextual (clic derecho, tecla Menú o Mayús+F10) también fija: así se puede
 * hacer con teclado y ratón, no solo con el dedo.
 */
import { IonContent, IonIcon, IonPage, IonToast } from "@ionic/vue";
import { onMounted, ref } from "vue";

import { usarDependencias } from "../../dependencias";
import { MODULOS } from "../../modulos/registro";
import type { ModuloApp } from "../../modulos/tipos";
import { useModulosFijados } from "../shell/modulos-fijados";
import { marcarOrigen } from "../shell/origen-portal";

const PRESION_LARGA_MS = 500;

const deps = usarDependencias();
const { ids: fijados, fijar } = useModulosFijados();

/** Texto bajo cada módulo; sale de su anillo. Sin datos (o sin red) queda vacío. */
const conteos = ref<Record<string, string>>({});
const aviso = ref(false);

onMounted(async () => {
  try {
    const metricas = await deps.dashboard.metricas();
    for (const m of MODULOS) {
      if (!m.anillo) continue;
      const { etiqueta } = await m.anillo({ metricas, deps });
      conteos.value = { ...conteos.value, [m.id]: etiqueta };
    }
  } catch {
    // Los conteos son decorativos: si fallan, la cuadrícula sigue sirviendo para navegar.
  }
});

let temporizador: ReturnType<typeof setTimeout> | null = null;
/** Si la presión actual ya fijó, el clic que llega al soltar no debe navegar. */
let fijadoEnEstaPresion = false;

function cancelar(): void {
  if (temporizador) clearTimeout(temporizador);
  temporizador = null;
}

async function fijarYAvisar(m: ModuloApp): Promise<void> {
  fijadoEnEstaPresion = true;
  await fijar(m.id);
  aviso.value = true;
}

function alPresionar(m: ModuloApp): void {
  fijadoEnEstaPresion = false;
  cancelar();
  temporizador = setTimeout(() => {
    temporizador = null;
    void fijarYAvisar(m);
  }, PRESION_LARGA_MS);
}

function alMenuContextual(evento: Event, m: ModuloApp): void {
  evento.preventDefault();
  cancelar();
  // En Android la presión larga dispara también `contextmenu`: no se fija dos veces.
  if (!fijadoEnEstaPresion) void fijarYAvisar(m);
}

function alTocar(evento: MouseEvent, navegar: (e?: MouseEvent) => unknown): void {
  cancelar();
  if (fijadoEnEstaPresion) {
    evento.preventDefault();
    fijadoEnEstaPresion = false;
    return;
  }
  if (evento.currentTarget instanceof Element) marcarOrigen(evento.currentTarget);
  void navegar(evento);
}
</script>

<template>
  <ion-page>
    <ion-content class="ion-padding">
      <h1 data-entrada class="mas__titulo">Módulos</h1>
      <p data-entrada class="mas__ayuda">Mantén presionado un módulo para fijarlo en la barra.</p>
      <ul data-entrada class="mas__rejilla">
        <li v-for="m in MODULOS" :key="m.id">
          <router-link v-slot="{ href, navigate }" :to="`/${m.id}`" custom>
            <a
              :href="href"
              class="mas__modulo"
              :style="{ '--c': m.color }"
              @click="alTocar($event, navigate)"
              @pointerdown="alPresionar(m)"
              @pointerup="cancelar"
              @pointerleave="cancelar"
              @pointercancel="cancelar"
              @contextmenu="alMenuContextual($event, m)"
            >
              <span class="mas__icono"><ion-icon :icon="m.icono" aria-hidden="true" /></span>
              <span>
                <b>{{ m.nombre }}</b>
                <small v-if="conteos[m.id]">{{ conteos[m.id] }}</small>
                <small v-if="fijados.includes(m.id)" class="mas__fijado">En la barra</small>
              </span>
            </a>
          </router-link>
        </li>
      </ul>
      <ion-toast
        :is-open="aviso"
        message="Fijado en la barra"
        :duration="1800"
        position="bottom"
        @did-dismiss="aviso = false"
      />
    </ion-content>
  </ion-page>
</template>

<style scoped>
.mas__titulo {
  margin: 8px 0 4px;
  font-size: 28px;
  font-weight: 600;
}

.mas__ayuda {
  margin: 0 0 18px;
  color: var(--tenue);
  font-size: 13px;
}

.mas__rejilla {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.mas__modulo {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 12px;
  min-height: 120px;
  padding: 16px;
  border: 1px solid color-mix(in srgb, var(--c) 45%, transparent);
  border-radius: 20px;
  background:
    radial-gradient(
      120% 120% at 0% 0%,
      color-mix(in srgb, var(--c) 28%, transparent),
      transparent 60%
    ),
    var(--panel);
  color: var(--texto);
  text-decoration: none;
  /* Sin esto, la presión larga en móvil abre la selección de texto o el menú del enlace. */
  user-select: none;
  -webkit-touch-callout: none;
  -webkit-tap-highlight-color: transparent;
  transition: transform 0.25s;
}

.mas__modulo:hover {
  transform: translateY(-3px);
}

.mas__modulo:focus-visible {
  outline: 2px solid var(--c);
  outline-offset: 2px;
}

.mas__icono {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 10px;
  background: color-mix(in srgb, var(--c) 22%, transparent);
  color: var(--c);
  font-size: 18px;
}

.mas__modulo b {
  display: block;
  font-size: 15px;
}

.mas__modulo small {
  display: block;
  color: var(--tenue);
  font-size: 12px;
}

.mas__modulo .mas__fijado {
  color: var(--c);
}

@media (prefers-reduced-motion: reduce) {
  .mas__modulo {
    transition: none;
  }

  .mas__modulo:hover {
    transform: none;
  }
}
</style>
