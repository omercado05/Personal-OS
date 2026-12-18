/**
 * Fechas de tareas: conversión para `<input type="datetime-local">` (porta `isoToLocalInput`
 * y `localInputToIso` de `frontend/lib/tasks.ts`) y formatos para mostrar.
 */
import type { TaskStatus } from "../../dominio/constantes";

const dos = (n: number) => String(n).padStart(2, "0");

/** Instante ISO → valor de `datetime-local` en hora local (`2026-12-17T23:30`). */
export function isoAInputLocal(iso: string | null | undefined): string {
  if (!iso) return "";
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return "";
  return `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}T${dos(
    fecha.getHours(),
  )}:${dos(fecha.getMinutes())}`;
}

/** Valor de `datetime-local` (hora local) → instante ISO. Vacío o inválido → `null`. */
export function inputLocalAIso(valor: string | null | undefined): string | null {
  if (!valor) return null;
  const fecha = new Date(valor);
  return Number.isNaN(fecha.getTime()) ? null : fecha.toISOString();
}

/** Pendiente y con la fecha límite ya pasada (mismo criterio que `overdue` en la API). */
export function estaVencida(
  tarea: { status: TaskStatus; dueAt: string | null },
  ahora: Date = new Date(),
): boolean {
  return tarea.status === "PENDING" && tarea.dueAt !== null && new Date(tarea.dueAt) < ahora;
}

const formatoHora = new Intl.DateTimeFormat("es", { hour: "2-digit", minute: "2-digit" });
const formatoFecha = new Intl.DateTimeFormat("es", { day: "numeric", month: "short" });
const formatoLargo = new Intl.DateTimeFormat("es", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

/** «23:30» para hoy; «18 dic, 09:00» para otro día. */
export function vencimientoCorto(iso: string, ahora: Date = new Date()): string {
  const fecha = new Date(iso);
  const mismoDia = fecha.toDateString() === ahora.toDateString();
  return mismoDia
    ? formatoHora.format(fecha)
    : `${formatoFecha.format(fecha)}, ${formatoHora.format(fecha)}`;
}

/** «jueves, 17 de diciembre de 2026, 23:30», para el detalle. */
export function vencimientoLargo(iso: string): string {
  return formatoLargo.format(new Date(iso));
}
