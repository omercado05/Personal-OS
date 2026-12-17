/**
 * Anillos del panel «Hoy» (spec 7.5). Funciones puras: el repositorio hace las
 * consultas y aquí solo se convierten los conteos en una fracción entre 0 y 1.
 */
import { datePartsInTimeZone, formatDateInTimeZone } from "../lib/timezone.js";

export interface AnilloConteo {
  valor: number;
  completadas: number;
  total: number;
}

export interface AnilloDias {
  valor: number;
  dias: number;
}

export interface Anillos {
  tareas: AnilloConteo;
  proyectos: AnilloConteo;
  conocimiento: AnilloDias;
}

/** Días que abarca el anillo de conocimiento: hoy y los 6 anteriores. */
export const DIAS_CONOCIMIENTO = 7;

/** Completadas hoy ÷ (pendientes de hoy + vencidas + completadas hoy). Sin tareas, lleno. */
export function anilloTareas(c: {
  pendientesHoy: number;
  vencidas: number;
  completadasHoy: number;
}): AnilloConteo {
  const total = c.pendientesHoy + c.vencidas + c.completadasHoy;
  return {
    valor: total === 0 ? 1 : c.completadasHoy / total,
    completadas: c.completadasHoy,
    total,
  };
}

/** Completadas ÷ total de las tareas de proyectos en progreso. Sin tareas, vacío. */
export function anilloProyectos(c: { completadas: number; total: number }): AnilloConteo {
  return {
    valor: c.total === 0 ? 0 : c.completadas / c.total,
    completadas: c.completadas,
    total: c.total,
  };
}

/** Clave `YYYY-MM-DD` del día local (del cliente si hay zona; si no, del servidor). */
function claveDia(date: Date, timeZone?: string): string {
  if (timeZone) {
    return formatDateInTimeZone(date, timeZone);
  }
  const mes = String(date.getMonth() + 1).padStart(2, "0");
  const dia = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${mes}-${dia}`;
}

/**
 * Días distintos, entre hoy y los 6 anteriores, con alguna fecha ÷ 7.
 * Se comparan fechas de calendario locales (no instantes) para que una nota de
 * las 23:30 locales cuente en su día aunque en UTC ya sea el siguiente.
 */
export function anilloConocimiento(fechas: Date[], ahora: Date, timeZone?: string): AnilloDias {
  const { year, month, day } = timeZone
    ? datePartsInTimeZone(ahora, timeZone)
    : { year: ahora.getFullYear(), month: ahora.getMonth() + 1, day: ahora.getDate() };
  const ventana = new Set<string>();
  for (let atras = 0; atras < DIAS_CONOCIMIENTO; atras += 1) {
    // Date.UTC solo normaliza la fecha de calendario; la clave no depende de zona.
    ventana.add(new Date(Date.UTC(year, month - 1, day - atras)).toISOString().slice(0, 10));
  }
  const conActividad = new Set<string>();
  for (const fecha of fechas) {
    const clave = claveDia(fecha, timeZone);
    if (ventana.has(clave)) {
      conActividad.add(clave);
    }
  }
  const dias = conActividad.size;
  return { valor: dias / DIAS_CONOCIMIENTO, dias };
}
