import type { RouteRecordRaw } from "vue-router";

/** Rutas públicas de acceso; el router de la Tarea 5 las suma a las de los módulos. */
export const rutasAcceso: RouteRecordRaw[] = [
  {
    path: "/acceso",
    name: "acceso",
    component: () => import("./LoginPagina.vue"),
    meta: { publica: true },
  },
  {
    path: "/acceso/recuperar",
    name: "recuperar-clave",
    component: () => import("./RecuperarPagina.vue"),
    meta: { publica: true },
  },
];
