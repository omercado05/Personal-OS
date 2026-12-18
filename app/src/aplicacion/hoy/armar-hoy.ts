/**
 * Casos de uso de «Hoy»: arma los anillos del núcleo a partir del registro de módulos y
 * calcula el porcentaje del centro. No sabe de Vue ni de la API: recibe las fichas y el
 * contexto ya armados.
 */
import type { ContextoHoy, ModuloApp } from "../../modulos/tipos";
import { esSinConexion } from "../tareas/mensajes";

export interface AnilloHoy {
  id: string;
  color: string;
  /** Avance entre 0 y 1. */
  valor: number;
  etiqueta: string;
}

function acotar(valor: number): number {
  return Number.isFinite(valor) ? Math.min(1, Math.max(0, valor)) : 0;
}

/**
 * Un anillo por cada módulo que declara `anillo`, en el orden del registro. Se calculan en
 * paralelo; si uno falla (p. ej. un módulo futuro que pide datos propios y no hay red), queda
 * vacío con «Sin datos» en vez de dejar «Hoy» sin núcleo.
 */
export async function armarAnillos(
  modulos: readonly ModuloApp[],
  ctx: ContextoHoy,
): Promise<AnilloHoy[]> {
  const conAnillo = modulos.filter(
    (m): m is ModuloApp & { anillo: NonNullable<ModuloApp["anillo"]> } => !!m.anillo,
  );
  return Promise.all(
    conAnillo.map(async (m) => {
      try {
        const { valor, etiqueta } = await m.anillo(ctx);
        return { id: m.id, color: m.color, valor: acotar(valor), etiqueta };
      } catch {
        return { id: m.id, color: m.color, valor: 0, etiqueta: "Sin datos" };
      }
    }),
  );
}

/** Media de los anillos en porcentaje entero (spec 7.5). Sin anillos, 0. */
export function promedioCentro(anillos: readonly Pick<AnilloHoy, "valor">[]): number {
  if (anillos.length === 0) return 0;
  const suma = anillos.reduce((total, a) => total + acotar(a.valor), 0);
  return Math.round((suma / anillos.length) * 100);
}

/**
 * «Jueves 17 de diciembre». `Intl` decide el día de la semana según la zona del dispositivo
 * (la zona solo se pasa en los tests). La mayúscula va aquí y no en CSS para que también la
 * lean así los lectores de pantalla.
 */
export function fechaDeHoy(fecha: Date = new Date(), zona?: string): string {
  // Por partes: según la versión de ICU, `format` pone o no una coma tras el día de la
  // semana («jueves, 17 de diciembre»); el prototipo va sin ella.
  const partes = new Intl.DateTimeFormat("es", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: zona,
  }).formatToParts(fecha);
  const parte = (tipo: Intl.DateTimeFormatPartTypes) =>
    partes.find((p) => p.type === tipo)?.value ?? "";
  const texto = `${parte("weekday")} ${parte("day")} de ${parte("month")}`;
  return texto.charAt(0).toLocaleUpperCase("es") + texto.slice(1);
}

export const MENSAJE_SIN_CONEXION_HOY =
  "Sin conexión. Cuando vuelvas a tener internet, desliza hacia abajo o toca «Reintentar».";
export const MENSAJE_ERROR_HOY = "No se pudo cargar tu resumen del día.";

/** Mensaje para la pantalla cuando fallan las métricas (mira `code`/`status`, como Tareas). */
export function mensajeDeErrorHoy(error: unknown): string {
  return esSinConexion(error) ? MENSAJE_SIN_CONEXION_HOY : MENSAJE_ERROR_HOY;
}
