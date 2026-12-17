/**
 * Reglas puras de la búsqueda global: qué filtros hay, cuándo vale la pena consultar y a
 * qué módulo y detalle lleva cada resultado. Todo sale del registro de módulos, así que un
 * módulo nuevo con `busqueda` aparece solo como chip y sus resultados toman su color.
 */
import type { TipoBusqueda } from "../../aplicacion/puertos";
import {
  KNOWLEDGE_CATEGORY_LABELS,
  PROJECT_STATUS_LABELS,
  TASK_STATUS_LABELS,
} from "../../dominio/constantes";
import type { ResultadoBusqueda, TipoResultadoBusqueda } from "../../dominio/modelos";
import type { ModuloApp } from "../../modulos/tipos";

export interface FiltroBusqueda {
  tipo: TipoBusqueda;
  etiqueta: string;
}

/** Espera tras la última tecla antes de consultar a la API. */
export const ESPERA_BUSQUEDA_MS = 300;
/** Con una sola letra casi todo coincide: no aporta y carga a la API. */
export const MINIMO_CARACTERES = 2;
/** La API rechaza términos más largos (`search.schema.ts`). */
export const MAXIMO_CARACTERES = 255;
export const RESULTADOS_POR_PAGINA = 20;

/** «Todo» más un filtro por cada módulo que declara `busqueda`, en el orden del registro. */
export function filtrosDeBusqueda(modulos: readonly ModuloApp[]): FiltroBusqueda[] {
  return [
    { tipo: "all", etiqueta: "Todo" },
    ...modulos.flatMap((m) =>
      m.busqueda ? [{ tipo: m.busqueda.tipo, etiqueta: m.busqueda.etiqueta }] : [],
    ),
  ];
}

export function consultaValida(texto: string): boolean {
  return texto.trim().length >= MINIMO_CARACTERES;
}

/**
 * El filtro va en plural (`tasks`) y cada resultado trae su tipo en singular (`task`): es
 * el contrato de la API, que no cambia.
 */
const FILTRO_DE_RESULTADO: Record<TipoResultadoBusqueda, Exclude<TipoBusqueda, "all">> = {
  task: "tasks",
  project: "projects",
  knowledge: "knowledge",
};

export function moduloDeResultado(
  resultado: ResultadoBusqueda,
  modulos: readonly ModuloApp[],
): ModuloApp | undefined {
  const tipo = FILTRO_DE_RESULTADO[resultado.kind];
  return modulos.find((m) => m.busqueda?.tipo === tipo);
}

/** Detalle del resultado: `/<módulo>/<id>` (lo declaran las Tareas 7–9). */
export function rutaDeResultado(
  resultado: ResultadoBusqueda,
  modulos: readonly ModuloApp[],
): string | undefined {
  const modulo = moduloDeResultado(resultado, modulos);
  return modulo ? `/${modulo.id}/${encodeURIComponent(resultado.id)}` : undefined;
}

function etiquetaDe(tabla: Record<string, string>, valor: string): string {
  return (Object.hasOwn(tabla, valor) && tabla[valor]) || valor;
}

/** Segunda línea de un resultado: «Proyectos · En progreso», «Conocimiento · Redes». */
export function textoMeta(resultado: ResultadoBusqueda, nombreModulo: string): string {
  let detalle: string | undefined;
  if (resultado.kind === "task" && resultado.status) {
    detalle = etiquetaDe(TASK_STATUS_LABELS, resultado.status);
  } else if (resultado.kind === "project" && resultado.status) {
    detalle = etiquetaDe(PROJECT_STATUS_LABELS, resultado.status);
  } else if (resultado.kind === "knowledge" && resultado.category) {
    detalle = etiquetaDe(KNOWLEDGE_CATEGORY_LABELS, resultado.category);
  }
  return detalle ? `${nombreModulo} · ${detalle}` : nombreModulo;
}
