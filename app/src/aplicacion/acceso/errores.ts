/**
 * Errores de acceso con un código propio y un mensaje listo para la pantalla.
 *
 * El adaptador de Supabase traduce sus errores a `ErrorAuth`; así la UI y los casos de uso
 * deciden qué mostrar sin conocer los códigos de Supabase.
 */

export type CodigoErrorAuth =
  | "CREDENCIALES"
  | "CODIGO_INVALIDO"
  | "SIN_CONEXION"
  | "DEMASIADOS_INTENTOS"
  | "CLAVE_IGUAL"
  | "CLAVE_DEBIL"
  | "SIN_SESION"
  | "DESCONOCIDO";

export const MENSAJES_ERROR_AUTH: Readonly<Record<CodigoErrorAuth, string>> = {
  CREDENCIALES: "Correo o clave incorrectos.",
  CODIGO_INVALIDO: "El código no es válido o ya venció. Pide uno nuevo.",
  SIN_CONEXION: "No hay conexión. Revisa tu internet e inténtalo de nuevo.",
  DEMASIADOS_INTENTOS: "Hiciste muchos intentos seguidos. Espera un minuto y vuelve a probar.",
  CLAVE_IGUAL: "La clave nueva tiene que ser distinta de la anterior.",
  CLAVE_DEBIL: "Esa clave es fácil de adivinar. Prueba con una más larga.",
  SIN_SESION: "Pasó demasiado tiempo desde que verificaste el código. Pide uno nuevo.",
  DESCONOCIDO: "Algo salió mal. Inténtalo de nuevo en un momento.",
};

/** Aviso del login cuando la sesión no se pudo renovar (foco de revisión 1). */
export const AVISO_SESION_EXPIRADA = "Tu sesión expiró. Inicia sesión de nuevo.";

export class ErrorAuth extends Error {
  readonly codigo: CodigoErrorAuth;

  constructor(codigo: CodigoErrorAuth, message: string = MENSAJES_ERROR_AUTH[codigo]) {
    super(message);
    this.name = "ErrorAuth";
    this.codigo = codigo;
  }
}

export function codigoDeError(error: unknown): CodigoErrorAuth {
  return error instanceof ErrorAuth ? error.codigo : "DESCONOCIDO";
}

/** Mensaje para mostrar ante cualquier error, conocido o no. */
export function mensajeDeError(error: unknown): string {
  return MENSAJES_ERROR_AUTH[codigoDeError(error)];
}
