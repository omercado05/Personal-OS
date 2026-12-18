/** Ficha del módulo Proyectos: rutas, anillo y tarjeta de «Hoy» y tipo de búsqueda. */
import { folderOutline } from "ionicons/icons";
import { defineAsyncComponent } from "vue";

import type { ModuloApp } from "../tipos";

export const fichaProyectos: ModuloApp = {
  id: "proyectos",
  nombre: "Proyectos",
  color: "var(--proyectos)",
  icono: folderOutline,
  dosPaneles: true,
  // `nuevo` va antes que `:id` por claridad (el router de Vue ya prioriza la ruta fija).
  rutas: [
    { path: "/proyectos", name: "proyectos", component: () => import("./ListaPagina.vue") },
    {
      path: "/proyectos/nuevo",
      name: "proyectos-nuevo",
      component: () => import("./FormularioPagina.vue"),
    },
    {
      path: "/proyectos/:id",
      name: "proyectos-detalle",
      component: () => import("./DetallePagina.vue"),
    },
    {
      path: "/proyectos/:id/editar",
      name: "proyectos-editar",
      component: () => import("./FormularioPagina.vue"),
    },
  ],
  anillo: ({ metricas }) => {
    const { valor, completadas, total } = metricas.anillos.proyectos;
    return { valor, etiqueta: `${completadas} de ${total} tareas` };
  },
  // Asíncrona: «Hoy» la carga cuando la pinta y no engorda el arranque de la app.
  tarjetaHoy: defineAsyncComponent(() => import("./TarjetaHoy.vue")),
  busqueda: { tipo: "projects", etiqueta: "Proyectos" },
};
