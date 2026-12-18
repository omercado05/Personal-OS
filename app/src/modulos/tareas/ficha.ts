/** Ficha del módulo Tareas: rutas, anillo de «Hoy», su tarjeta y el filtro de búsqueda. */
import { checkboxOutline } from "ionicons/icons";

import type { ModuloApp } from "../tipos";
import TarjetaHoy from "./TarjetaHoy.vue";

export const fichaTareas: ModuloApp = {
  id: "tareas",
  nombre: "Tareas",
  color: "var(--tareas)",
  icono: checkboxOutline,
  dosPaneles: true,
  rutas: [
    { path: "/tareas", name: "tareas", component: () => import("./ListaPagina.vue") },
    // Antes que `/tareas/:id` para leerse en orden, aunque el router ya prioriza lo estático.
    {
      path: "/tareas/nueva",
      name: "tareas-nueva",
      component: () => import("./FormularioPagina.vue"),
    },
    { path: "/tareas/:id", name: "tarea", component: () => import("./DetallePagina.vue") },
    {
      path: "/tareas/:id/editar",
      name: "tarea-editar",
      component: () => import("./FormularioPagina.vue"),
    },
  ],
  anillo: ({ metricas }) => {
    const { valor, completadas, total } = metricas.anillos.tareas;
    return { valor, etiqueta: `${completadas} de ${total} hoy` };
  },
  tarjetaHoy: TarjetaHoy,
  busqueda: { tipo: "tasks", etiqueta: "Tareas" },
};
