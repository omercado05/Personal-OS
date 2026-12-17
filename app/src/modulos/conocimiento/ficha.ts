/** Ficha del módulo Conocimiento (esqueleto de la Tarea 5; la Tarea 9 la completa). */
import { documentTextOutline } from "ionicons/icons";

import type { ModuloApp } from "../tipos";

export const fichaConocimiento: ModuloApp = {
  id: "conocimiento",
  nombre: "Conocimiento",
  color: "var(--notas)",
  icono: documentTextOutline,
  rutas: [
    {
      path: "/conocimiento",
      name: "conocimiento",
      component: () => import("./ConocimientoPagina.vue"),
    },
  ],
  anillo: ({ metricas }) => {
    const { valor, dias } = metricas.anillos.conocimiento;
    return { valor, etiqueta: `${dias} de 7 días` };
  },
  busqueda: { tipo: "knowledge", etiqueta: "Conocimiento" },
};
