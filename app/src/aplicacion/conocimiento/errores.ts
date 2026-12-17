/**
 * Traduce un fallo al llamar a la API a un caso que la pantalla sabe mostrar.
 *
 * No importa `ErrorApi` (es de infraestructura): mira solo `status` y `code`, que es el
 * contrato que expone el cliente HTTP. `SIN_CONEXION` lo genera el cliente cuando `fetch`
 * no llega al servidor.
 */
import { AVISO_SESION_EXPIRADA } from "../acceso/errores";

export type TipoFallo = "sin-conexion" | "sesion-expirada" | "no-encontrada" | "invalida" | "otro";

export const MENSAJE_SIN_CONEXION = "No hay conexión. Revisa tu internet e inténtalo de nuevo.";
export const MENSAJE_NO_ENCONTRADA = "Esta nota no existe o ya se borró.";

interface ConCodigo {
  status?: unknown;
  code?: unknown;
}

function enLineaPorDefecto(): boolean {
  return typeof navigator === "undefined" || navigator.onLine !== false;
}

export function tipoDeFallo(error: unknown, enLinea: boolean = enLineaPorDefecto()): TipoFallo {
  const { status, code } = (typeof error === "object" && error !== null ? error : {}) as ConCodigo;
  if (code === "SIN_CONEXION" || !enLinea) return "sin-conexion";
  if (code === "SESION_EXPIRADA") return "sesion-expirada";
  if (status === 404) return "no-encontrada";
  if (status === 400) return "invalida";
  return "otro";
}

/** Mensaje para la pantalla; `generico` es el texto propio de cada una («No se pudo…»). */
export function mensajeDeFallo(
  error: unknown,
  generico: string,
  enLinea: boolean = enLineaPorDefecto(),
): string {
  switch (tipoDeFallo(error, enLinea)) {
    case "sin-conexion":
      return MENSAJE_SIN_CONEXION;
    case "sesion-expirada":
      return AVISO_SESION_EXPIRADA;
    case "no-encontrada":
      return MENSAJE_NO_ENCONTRADA;
    case "invalida":
      // El backend valida con mensajes en español («El título es obligatorio»).
      return error instanceof Error && error.message ? error.message : generico;
    default:
      return generico;
  }
}
