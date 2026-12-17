<script setup lang="ts">
/**
 * Tarjeta de «Hoy»: la última nota editada. La API ordena por `updatedAt` descendente, así
 * que basta con pedir una. Se carga sola porque «Hoy» apila las tarjetas sin pasarles datos.
 */
import { onBeforeUnmount, onMounted, ref } from "vue";
import { RouterLink } from "vue-router";

import { mensajeDeFallo } from "../../aplicacion/conocimiento/errores";
import { haceCuanto } from "../../aplicacion/conocimiento/tiempo";
import { usarDependencias } from "../../dependencias";
import { KNOWLEDGE_CATEGORY_LABELS } from "../../dominio/constantes";
import type { NotaConocimiento } from "../../dominio/modelos";
import { rutaDetalle, rutaNueva } from "./navegacion";
import "./conocimiento.css";

const { conocimiento } = usarDependencias();

const nota = ref<NotaConocimiento | null>(null);
const estado = ref<"cargando" | "listo" | "error">("cargando");
const error = ref("");
let activa = true;

async function cargar(): Promise<void> {
  estado.value = "cargando";
  try {
    const { items } = await conocimiento.listar({ page: 1, pageSize: 1 });
    if (!activa) return;
    nota.value = items[0] ?? null;
    estado.value = "listo";
  } catch (causa) {
    if (!activa) return;
    error.value = mensajeDeFallo(causa, "No se pudo cargar tu última nota.");
    estado.value = "error";
  }
}

onMounted(() => void cargar());
onBeforeUnmount(() => {
  activa = false;
});
</script>

<template>
  <section class="conocimiento__tarjeta tarjeta-hoy" aria-labelledby="tarjeta-hoy-conocimiento">
    <h2 id="tarjeta-hoy-conocimiento" class="conocimiento__meta tarjeta-hoy__titulo">
      Última nota
      <em v-if="estado === 'listo' && nota">{{ haceCuanto(nota.updatedAt) }}</em>
    </h2>

    <div v-if="estado === 'cargando'" aria-busy="true">
      <span class="conocimiento__solo-lectores" role="status">Cargando tu última nota…</span>
      <div class="tarjeta-hoy__hueso" aria-hidden="true" />
    </div>

    <div v-else-if="estado === 'error'" class="tarjeta-hoy__aviso" role="alert">
      <p>{{ error }}</p>
      <button type="button" class="conocimiento__boton conocimiento__boton--sutil" @click="cargar">
        Reintentar
      </button>
    </div>

    <router-link v-else-if="nota" :to="rutaDetalle(nota.id)" class="tarjeta-hoy__enlace">
      <span class="tarjeta-hoy__nota">{{ nota.title }}</span>
      <span class="tarjeta-hoy__categoria">{{ KNOWLEDGE_CATEGORY_LABELS[nota.category] }}</span>
    </router-link>

    <div v-else class="tarjeta-hoy__aviso">
      <p>Todavía no tienes notas.</p>
      <router-link :to="rutaNueva" class="conocimiento__boton conocimiento__boton--sutil">
        Escribir una
      </router-link>
    </div>
  </section>
</template>

<style scoped>
.tarjeta-hoy {
  --c: var(--notas);
}

.tarjeta-hoy__titulo {
  margin: 0 0 6px;
  font-family: var(--fuente-texto);
}

.tarjeta-hoy__enlace {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 2px;
  min-height: var(--tactil-min);
  color: var(--texto);
  text-decoration: none;
}

.tarjeta-hoy__nota {
  font-size: 14px;
  overflow-wrap: anywhere;
}

.tarjeta-hoy__categoria {
  color: var(--tenue);
  font-size: 12px;
}

.tarjeta-hoy__aviso {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  color: var(--tenue);
  font-size: 14px;
}

.tarjeta-hoy__aviso p {
  margin: 0;
}

.tarjeta-hoy__hueso {
  height: 20px;
  border-radius: 8px;
  background: color-mix(in srgb, var(--texto) 6%, transparent);
}
</style>
