/**
 * Mensajes de error de Tareas listos para la pantalla. Se mira `status`/`code` del error sin
 * importar `ErrorApi` (vive en infraestructura y la aplicación no depende de ella).
 */

export type AccionTareas = "cargar" | "guardar" | "borrar" | "alternar";

const POR_ACCION: Readonly<Record<AccionTareas, string>> = {
  cargar: "No se pudieron cargar las tareas.",
  guardar: "No se pudo guardar la tarea. Inténtalo de nuevo.",
  borrar: "No se pudo borrar la tarea. Inténtalo de nuevo.",
  alternar: "No se pudo actualizar la tarea. Inténtalo de nuevo.",
};

export const MENSAJE_SIN_CONEXION = "Sin conexión. Revisa tu internet y vuelve a intentarlo.";
export const MENSAJE_NO_EXISTE = "Esta tarea ya no existe. Puede que la hayas borrado.";

interface ErrorConEstado {
  status?: unknown;
  code?: unknown;
  message?: unknown;
}

export function esSinConexion(error: unknown): boolean {
  const e = (error ?? {}) as ErrorConEstado;
  return e.code === "SIN_CONEXION" || e.status === 0;
}

export function esNoEncontrada(error: unknown): boolean {
  return ((error ?? {}) as ErrorConEstado).status === 404;
}

export function mensajeDeErrorTareas(error: unknown, accion: AccionTareas): string {
  const e = (error ?? {}) as ErrorConEstado;
  if (esSinConexion(error)) return MENSAJE_SIN_CONEXION;
  if (esNoEncontrada(error)) return MENSAJE_NO_EXISTE;
  // Los 400 traen el motivo de la validación del backend, ya en español.
  if (e.status === 400 && typeof e.message === "string" && e.message) return e.message;
  return POR_ACCION[accion];
}
