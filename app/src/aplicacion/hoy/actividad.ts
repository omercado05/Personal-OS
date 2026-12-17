/**
 * Datos de «Tu actividad» listos para graficar: etiquetas en español y orden de lectura.
 * Vive aparte de Chart.js para poder probarlo sin canvas.
 */
import {
  KNOWLEDGE_CATEGORY_LABELS,
  PROJECT_STATUSES,
  PROJECT_STATUS_LABELS,
  type KnowledgeCategory,
  type ProjectStatus,
} from "../../dominio/constantes";
import type { MetricasDashboard } from "../../dominio/modelos";

/** Meses que muestra el gráfico de líneas. */
export const MESES_ACTIVIDAD = 6;

// Tabla fija y no `Intl`: según la versión de ICU, septiembre sale «sep» o «sept».
const MESES_CORTOS = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "sep",
  "oct",
  "nov",
  "dic",
];

export interface Actividad {
  categorias: { etiqueta: string; valor: number }[];
  estados: { clave: string; etiqueta: string; valor: number }[];
  meses: { etiqueta: string; entradas: number; proyectos: number }[];
  /** Sin nada que graficar: la vista muestra un aviso en vez de tres gráficos vacíos. */
  vacia: boolean;
}

/** «2026-10» → «oct». Si no se reconoce, se deja tal cual. */
function mesCorto(mes: string): string {
  return MESES_CORTOS[Number(mes.split("-")[1]) - 1] ?? mes;
}

export function prepararActividad(metricas: MetricasDashboard): Actividad {
  const categorias = [...metricas.knowledgeByCategory]
    .filter((c) => c.count > 0)
    .sort((a, b) => b.count - a.count)
    .map((c) => ({
      etiqueta: KNOWLEDGE_CATEGORY_LABELS[c.category as KnowledgeCategory] ?? c.category,
      valor: c.count,
    }));

  // Orden del dominio (idea → archivado): la dona se lee como el ciclo de vida.
  const orden = (estado: string) => {
    const i = PROJECT_STATUSES.indexOf(estado as ProjectStatus);
    return i === -1 ? PROJECT_STATUSES.length : i;
  };
  const estados = metricas.projectsByStatus
    .filter((e) => e.count > 0)
    .sort((a, b) => orden(a.status) - orden(b.status))
    .map((e) => ({
      clave: e.status,
      etiqueta: PROJECT_STATUS_LABELS[e.status as ProjectStatus] ?? e.status,
      valor: e.count,
    }));

  const meses = [...metricas.activity]
    .sort((a, b) => a.month.localeCompare(b.month))
    .slice(-MESES_ACTIVIDAD)
    .map((m) => ({ etiqueta: mesCorto(m.month), entradas: m.knowledge, proyectos: m.projects }));

  const vacia =
    categorias.length === 0 &&
    estados.length === 0 &&
    meses.every((m) => m.entradas === 0 && m.proyectos === 0);

  return { categorias, estados, meses, vacia };
}
