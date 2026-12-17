/**
 * Modelos del dominio tal como los devuelve la API. Los nombres de los tipos van en español,
 * pero los campos conservan los nombres JSON del backend para no traducir en cada adaptador.
 *
 * Los `id` llegan como string: el backend serializa sus BIGINT como cadena para no perder
 * precisión. Las fechas llegan como ISO 8601.
 */
import type { KnowledgeCategory, ProjectStatus, TaskPriority, TaskStatus } from "./constantes";

/** Entrada de conocimiento («nota»). */
export interface NotaConocimiento {
  id: string;
  title: string;
  content: string;
  category: KnowledgeCategory;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Proyecto {
  id: string;
  name: string;
  description: string | null;
  status: ProjectStatus;
  url: string | null;
  repositoryUrl: string | null;
  technologies: string[];
  createdAt: string;
  updatedAt: string;
}

/** Referencia mínima al proyecto vinculado a una tarea. */
export interface RefProyectoTarea {
  id: string;
  name: string;
}

export interface Tarea {
  id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueAt: string | null;
  completedAt: string | null;
  project: RefProyectoTarea | null;
  createdAt: string;
  updatedAt: string;
}

/** Etiqueta global de las notas. */
export interface Etiqueta {
  id: string;
  name: string;
}

/** Usuario autenticado (`GET /api/v1/me`). */
export interface Usuario {
  id: string;
  email: string | null;
  displayName: string | null;
}

/** Metadatos de paginación de los listados. */
export interface MetaLista {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

/** Conteo de tareas pendientes por día (`GET /api/v1/tasks?groupByDay=true`). */
export interface DiaTareas {
  date: string;
  count: number;
}

export interface TotalesDashboard {
  knowledge: number;
  projects: number;
  tags: number;
  categories: number;
}

/** Anillo calculado como «completadas ÷ total». `valor` va de 0 a 1. */
export interface AnilloConteo {
  valor: number;
  completadas: number;
  total: number;
}

/** Anillo calculado como «días con actividad ÷ 7». `valor` va de 0 a 1. */
export interface AnilloDias {
  valor: number;
  dias: number;
}

/** Anillos del panel «Hoy» (spec 7.5), calculados en el backend según la zona enviada. */
export interface Anillos {
  tareas: AnilloConteo;
  proyectos: AnilloConteo;
  conocimiento: AnilloDias;
}

/** Métricas del panel (`GET /api/v1/dashboard/metrics?tz=`). */
export interface MetricasDashboard {
  totals: TotalesDashboard;
  knowledgeByCategory: { category: string; count: number }[];
  projectsByStatus: { status: string; count: number }[];
  activity: { month: string; knowledge: number; projects: number }[];
  /** Tareas pendientes que vencen hoy. */
  tasksDueToday: number;
  /** Tareas pendientes vencidas (antes de ahora). */
  tasksOverdue: number;
  anillos: Anillos;
}

/** Lo más reciente de cada módulo (`GET /api/v1/dashboard`). */
export interface ResumenDashboard {
  recentKnowledge: NotaConocimiento[];
  recentProjects: Proyecto[];
}

export type TipoResultadoBusqueda = "knowledge" | "project" | "task";

/** Resultado de la búsqueda global (`GET /api/v1/search`). */
export interface ResultadoBusqueda {
  kind: TipoResultadoBusqueda;
  id: string;
  title: string;
  snippet: string;
  url?: string;
  category?: string;
  status?: string;
  /** Fecha límite (ISO); solo en tareas que la tienen. */
  dueAt?: string;
  tags: string[];
  updatedAt: string;
  createdAt: string;
}
