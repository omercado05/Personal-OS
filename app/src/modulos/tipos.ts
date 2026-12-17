/**
 * Contrato de un módulo de la app (spec 7.3). Cada módulo exporta una ficha `ModuloApp` y
 * el registro (`registro.ts`) arma con ellas el router, la barra inferior, «Más», la columna
 * lateral, «Hoy» y los filtros de la búsqueda.
 */
import type { Component } from "vue";
import type { RouteRecordRaw } from "vue-router";

import type { TipoBusqueda } from "../aplicacion/puertos";
import type { Dependencias } from "../dependencias";
import type { MetricasDashboard } from "../dominio/modelos";

/** Lo que «Hoy» le pasa a cada módulo para calcular su anillo. */
export interface ContextoHoy {
  metricas: MetricasDashboard;
  deps: Dependencias;
}

/** Valor de un anillo de «Hoy»: `valor` de 0 a 1 y un texto corto («3 de 5»). */
export interface ValorAnillo {
  valor: number;
  etiqueta: string;
}

export interface ModuloApp {
  /** Identificador y primer segmento de sus rutas: `tareas` → `/tareas…`. */
  id: string;
  nombre: string;
  /** Token de «Órbita» (`var(--tareas)`) o uno de `MODULO_COLORES_RESERVADOS`. */
  color: string;
  /** Icono de `ionicons/icons` (es un data-URI SVG, se pasa tal cual a `<ion-icon :icon>`). */
  icono: string;
  /** Pantallas propias, todas bajo `/<id>` y con `name` (el router lo exige para `hasRoute`). */
  rutas: RouteRecordRaw[];
  /**
   * Lista y detalle lado a lado en pantallas anchas (spec 7.3): la ruta `/<id>` es la lista
   * y las demás se abren a su derecha. Exige que cada ruta tenga un solo `component`.
   */
  dosPaneles?: boolean;
  anillo?: (ctx: ContextoHoy) => ValorAnillo | Promise<ValorAnillo>;
  tarjetaHoy?: Component;
  busqueda?: { tipo: Exclude<TipoBusqueda, "all">; etiqueta: string };
}
