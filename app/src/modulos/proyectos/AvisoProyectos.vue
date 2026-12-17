<script setup lang="ts">
/**
 * Aviso de estado (vacío, error o sin conexión) con su instrucción y, en el slot, la acción
 * para salir de él. Los errores se anuncian con `role="alert"`; el vacío, como estado.
 */
withDefaults(defineProps<{ titulo: string; texto?: string; error?: boolean }>(), {
  texto: "",
  error: false,
});
</script>

<template>
  <div
    class="pry__aviso"
    :class="{ 'pry__aviso--error': error }"
    :role="error ? 'alert' : 'status'"
  >
    <p>
      <strong>{{ titulo }}</strong>
      <template v-if="texto">{{ texto }}</template>
    </p>
    <slot />
  </div>
</template>
