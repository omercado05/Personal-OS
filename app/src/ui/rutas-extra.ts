import type { RouteRecordRaw } from "vue-router";

/**
 * Rutas de la app que no son de un módulo ni de acceso: la búsqueda global y la cuenta.
 * La columna lateral muestra sus enlaces porque el router ya tiene estos `name`.
 */
export const RUTAS_EXTRA: RouteRecordRaw[] = [
  { path: "/buscar", name: "buscar", component: () => import("./busqueda/BuscarPagina.vue") },
  { path: "/cuenta", name: "cuenta", component: () => import("./cuenta/CuentaPagina.vue") },
];
