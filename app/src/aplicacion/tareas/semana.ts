/**
 * La tira semanal de Tareas (spec 7.4: reemplaza al calendario mensual de la app vieja).
 * Las semanas empiezan el lunes y todo va en hora local, igual que `agrupar.ts`.
 */

export interface DiaSemana {
  /** `YYYY-MM-DD` local; coincide con las claves de `GET /tasks?groupByDay=true&tz=`. */
  fecha: string;
  /** «lun», «mar»… */
  etiqueta: string;
  /** Número del día del mes, para mostrarlo grande en la tira. */
  numero: number;
  esHoy: boolean;
}

/** Fijas en vez de `Intl` («lun.» con punto en algunos motores, «L» en otros). */
const ETIQUETAS = ["lun", "mar", "mié", "jue", "vie", "sáb", "dom"] as const;

const dos = (n: number) => String(n).padStart(2, "0");

/** Clave `YYYY-MM-DD` del día local de una fecha. */
export function claveDia(fecha: Date): string {
  return `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}`;
}

function lunesDe(ahora: Date): Date {
  const desdeLunes = (ahora.getDay() + 6) % 7;
  return new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() - desdeLunes);
}

/** Los 7 días (lunes a domingo) de la semana de `ahora`. */
export function diasDeSemana(ahora: Date = new Date()): DiaSemana[] {
  const lunes = lunesDe(ahora);
  const hoy = claveDia(ahora);
  return ETIQUETAS.map((etiqueta, i) => {
    // Se construye cada día con el constructor (no sumando 24 h) para no fallar en los
    // cambios de horario de verano.
    const dia = new Date(lunes.getFullYear(), lunes.getMonth(), lunes.getDate() + i);
    const fecha = claveDia(dia);
    return { fecha, etiqueta, numero: dia.getDate(), esHoy: fecha === hoy };
  });
}

export interface Rango {
  from: string;
  to: string;
}

/** `YYYY-MM-DD` → medianoche local de ese día (sin pasar por UTC, que lo correría un día). */
export function fechaDeClave(clave: string): Date {
  const [anio = NaN, mes = NaN, dia = NaN] = clave.split("-").map(Number);
  return new Date(anio, mes - 1, dia);
}

/** Rango `from`/`to` (ISO) que cubre un día local `YYYY-MM-DD` completo. */
export function rangoDelDia(fecha: string): Rango {
  const inicio = fechaDeClave(fecha);
  const fin = new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate(), 23, 59, 59, 999);
  return { from: inicio.toISOString(), to: fin.toISOString() };
}

/** Rango `from`/`to` (ISO) de lunes a domingo de la semana de `ahora`. */
export function rangoDeSemana(ahora: Date = new Date()): Rango {
  const lunes = lunesDe(ahora);
  const domingo = new Date(lunes.getFullYear(), lunes.getMonth(), lunes.getDate() + 6);
  return { from: rangoDelDia(claveDia(lunes)).from, to: rangoDelDia(claveDia(domingo)).to };
}
