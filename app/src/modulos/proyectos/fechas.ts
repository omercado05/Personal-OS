/** Formatos de fecha del módulo, en español y en la zona del dispositivo. */

const MISMO_ANIO = new Intl.DateTimeFormat("es", { day: "numeric", month: "short" });
const OTRO_ANIO = new Intl.DateTimeFormat("es", {
  day: "numeric",
  month: "short",
  year: "numeric",
});
const CON_HORA = new Intl.DateTimeFormat("es", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

/** «12 dic» (o «12 dic 2025» si no es de este año). Cadena vacía si la fecha no es válida. */
export function fechaCorta(iso: string, ahora: Date = new Date()): string {
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return "";
  return (fecha.getFullYear() === ahora.getFullYear() ? MISMO_ANIO : OTRO_ANIO).format(fecha);
}

/** «17 dic, 23:30» para el vencimiento de una tarea. */
export function fechaConHora(iso: string): string {
  const fecha = new Date(iso);
  return Number.isNaN(fecha.getTime()) ? "" : CON_HORA.format(fecha);
}
