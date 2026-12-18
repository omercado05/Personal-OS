/**
 * Cálculos de presentación del módulo Proyectos que no dependen de Vue: qué proyecto mostrar
 * como «en curso», el progreso de sus tareas y cómo leer los errores de la API.
 */
import type { Proyecto, Tarea } from "../../dominio/modelos";

/** El proyecto «en progreso» que se tocó por última vez, o `null` si no hay ninguno. */
export function proyectoEnCurso(proyectos: readonly Proyecto[]): Proyecto | null {
  let elegido: Proyecto | null = null;
  for (const p of proyectos) {
    if (p.status !== "in_progress") continue;
    if (!elegido || Date.parse(p.updatedAt) > Date.parse(elegido.updatedAt)) elegido = p;
  }
  return elegido;
}

export interface Progreso {
  /** De 0 a 1, para escalar la barra. */
  fraccion: number;
  /** Entero de 0 a 100, para el texto. */
  porcentaje: number;
}

export function progreso(completadas: number, total: number): Progreso {
  if (!(total > 0)) return { fraccion: 0, porcentaje: 0 };
  const fraccion = Math.min(1, Math.max(0, completadas / total));
  return { fraccion, porcentaje: Math.round(fraccion * 100) };
}

/*
 * Los errores se leen por forma (`status` / `code`) y no con `instanceof ErrorApi`: así la
 * capa de aplicación no importa nada de `infraestructura/` (las dependencias van hacia dentro).
 */
function campo(error: unknown, nombre: "status" | "code"): unknown {
  return typeof error === "object" && error !== null
    ? (error as Record<string, unknown>)[nombre]
    : undefined;
}

export function esSinConexion(error: unknown): boolean {
  return campo(error, "code") === "SIN_CONEXION";
}

export function esNoEncontrado(error: unknown): boolean {
  return campo(error, "status") === 404;
}

/** Texto para un fallo al cargar algo, con la instrucción de qué hacer. */
export function mensajeDeCarga(error: unknown, que: string): string {
  if (esSinConexion(error)) return "No hay conexión. Revisa tu internet y toca «Reintentar».";
  return `No se pudo cargar ${que}. Toca «Reintentar».`;
}

/** Lo que importa de una tarea para ordenarla dentro de su proyecto. */
interface TareaOrdenable {
  status: Tarea["status"];
  dueAt: string | null;
  completedAt: string | null;
}

function tiempo(iso: string | null, siFalta: number): number {
  const t = iso ? Date.parse(iso) : Number.NaN;
  return Number.isNaN(t) ? siFalta : t;
}

/**
 * Tareas del detalle: primero las pendientes, por vencimiento (las sin fecha al final), y
 * después las hechas, la más reciente arriba. No muta la lista recibida.
 */
export function ordenarTareasDeProyecto<T extends TareaOrdenable>(tareas: readonly T[]): T[] {
  return [...tareas].sort((a, b) => {
    const hechaA = a.status === "COMPLETED";
    const hechaB = b.status === "COMPLETED";
    if (hechaA !== hechaB) return hechaA ? 1 : -1;
    if (!hechaA) return comparar(tiempo(a.dueAt, Infinity), tiempo(b.dueAt, Infinity));
    return comparar(tiempo(b.completedAt, 0), tiempo(a.completedAt, 0));
  });
}

/** Resta segura: `Infinity - Infinity` daría NaN y desordenaría las tareas sin fecha. */
function comparar(a: number, b: number): number {
  return a === b ? 0 : a < b ? -1 : 1;
}
