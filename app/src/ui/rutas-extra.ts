import type { RouteRecordRaw } from "vue-router";

/**
 * Rutas de la app que no son de un módulo ni de acceso. La Tarea 10 suma aquí `/buscar`
 * (name `buscar`) y `/cuenta` (name `cuenta`): la columna lateral solo muestra esos enlaces
 * cuando el router ya tiene esas rutas.
 */
export const RUTAS_EXTRA: RouteRecordRaw[] = [];
