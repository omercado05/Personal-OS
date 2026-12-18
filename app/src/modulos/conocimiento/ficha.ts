/** Ficha del módulo Conocimiento: notas con categoría, etiquetas y contenido en texto plano. */
import { documentTextOutline } from "ionicons/icons";
import { defineAsyncComponent } from "vue";

import type { ModuloApp } from "../tipos";

export const fichaConocimiento: ModuloApp = {
  id: "conocimiento",
  nombre: "Conocimiento",
  color: "var(--notas)",
  icono: documentTextOutline,
  dosPaneles: true,
  // `nueva` es estática y el router la prefiere a `:id`, así que el orden no importa; igual
  // va primero para que se lea como se resuelve.
  rutas: [
    {
      path: "/conocimiento",
      name: "conocimiento",
      component: () => import("./ListaPagina.vue"),
    },
    {
      path: "/conocimiento/nueva",
      name: "conocimiento-nueva",
      component: () => import("./FormularioPagina.vue"),
    },
    {
      path: "/conocimiento/:id",
      name: "conocimiento-detalle",
      component: () => import("./DetallePagina.vue"),
    },
    {
      path: "/conocimiento/:id/editar",
      name: "conocimiento-editar",
      component: () => import("./FormularioPagina.vue"),
    },
  ],
  anillo: ({ metricas }) => {
    const { valor, dias } = metricas.anillos.conocimiento;
    return { valor, etiqueta: `${dias} de 7 días` };
  },
  // Diferida como las pantallas: el registro se importa al arrancar y no debe arrastrarla.
  tarjetaHoy: defineAsyncComponent(() => import("./TarjetaHoy.vue")),
  busqueda: { tipo: "knowledge", etiqueta: "Conocimiento" },
};
