/** Ficha del módulo Proyectos (esqueleto de la Tarea 5; la Tarea 8 la completa). */
import { folderOutline } from "ionicons/icons";

import type { ModuloApp } from "../tipos";

export const fichaProyectos: ModuloApp = {
  id: "proyectos",
  nombre: "Proyectos",
  color: "var(--proyectos)",
  icono: folderOutline,
  rutas: [
    { path: "/proyectos", name: "proyectos", component: () => import("./ProyectosPagina.vue") },
  ],
  anillo: ({ metricas }) => {
    const { valor, completadas, total } = metricas.anillos.proyectos;
    return { valor, etiqueta: `${completadas} de ${total} tareas` };
  },
  busqueda: { tipo: "projects", etiqueta: "Proyectos" },
};
