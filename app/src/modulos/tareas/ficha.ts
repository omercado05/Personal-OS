/** Ficha del módulo Tareas (esqueleto de la Tarea 5; la Tarea 7 la completa). */
import { checkboxOutline } from "ionicons/icons";

import type { ModuloApp } from "../tipos";

export const fichaTareas: ModuloApp = {
  id: "tareas",
  nombre: "Tareas",
  color: "var(--tareas)",
  icono: checkboxOutline,
  rutas: [{ path: "/tareas", name: "tareas", component: () => import("./TareasPagina.vue") }],
  anillo: ({ metricas }) => {
    const { valor, completadas, total } = metricas.anillos.tareas;
    return { valor, etiqueta: `${completadas} de ${total} hoy` };
  },
  busqueda: { tipo: "tasks", etiqueta: "Tareas" },
};
