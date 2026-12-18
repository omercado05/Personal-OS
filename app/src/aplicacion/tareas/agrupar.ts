/**
 * Agrupación de tareas por vencimiento para la lista en forma de línea de tiempo.
 * Porta `groupTasksByDue` y `DUE_GROUPS` de `frontend/lib/timeline.ts`.
 *
 * Todo se calcula en la hora local del dispositivo (foco de revisión 3): una tarea que vence a
 * las 23:30 locales es de «Hoy» aunque en UTC ya sea mañana.
 */
import type { TaskStatus } from "../../dominio/constantes";
import type { Tarea } from "../../dominio/modelos";

export interface GrupoLinea<K extends string, T> {
  clave: K;
  etiqueta: string;
  items: T[];
}

export type ClaveVencimiento = "overdue" | "today" | "upcoming" | "none" | "past";

export const GRUPOS_VENCIMIENTO: readonly { clave: ClaveVencimiento; etiqueta: string }[] = [
  { clave: "overdue", etiqueta: "Vencidas" },
  { clave: "today", etiqueta: "Hoy" },
  { clave: "upcoming", etiqueta: "Próximas" },
  { clave: "none", etiqueta: "Sin fecha" },
  { clave: "past", etiqueta: "Anteriores" },
];

function inicioDelDia(fecha: Date): Date {
  return new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
}

/** Clasifica una tarea según su vencimiento respecto del día local de `ahora`. */
export function claveVencimiento(
  tarea: { dueAt: string | null; status: TaskStatus },
  ahora: Date = new Date(),
): ClaveVencimiento {
  if (tarea.dueAt === null) return "none";
  const hoy = inicioDelDia(ahora);
  const manana = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + 1);
  const vence = new Date(tarea.dueAt);
  if (vence >= manana) return "upcoming";
  if (vence >= hoy) return "today";
  // Lo de días anteriores: si sigue pendiente está vencido; si no, es historia.
  return tarea.status === "PENDING" ? "overdue" : "past";
}

/** Reparte las tareas en los grupos (en su orden fijo) y omite los vacíos. */
export function agruparPorVencimiento<T extends Pick<Tarea, "dueAt" | "status">>(
  tareas: readonly T[],
  ahora: Date = new Date(),
): GrupoLinea<ClaveVencimiento, T>[] {
  const cubetas = new Map<ClaveVencimiento, T[]>(GRUPOS_VENCIMIENTO.map((g) => [g.clave, []]));
  for (const tarea of tareas) cubetas.get(claveVencimiento(tarea, ahora))!.push(tarea);
  return GRUPOS_VENCIMIENTO.map((g) => ({
    clave: g.clave,
    etiqueta: g.etiqueta,
    items: cubetas.get(g.clave)!,
  })).filter((g) => g.items.length > 0);
}
