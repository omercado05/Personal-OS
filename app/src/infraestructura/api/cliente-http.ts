/**
 * Cliente HTTP de la API. Conoce el contrato del backend (envelope `{ data, meta? }` y
 * errores `{ error: { code, message } }`) y la renovación de la sesión; los adaptadores
 * `*.api.ts` solo arman rutas y cuerpos.
 */
import type { ProveedorSesion } from "../../aplicacion/puertos";

/**
 * Llama a la API y devuelve la respuesta ya desempaquetada:
 * - con `meta` (listados): `{ items: data, meta }`, que es la forma de `Lista<T>`;
 * - sin `meta`: `data` tal cual;
 * - `204 No Content`: `null`.
 */
export type ClienteHttp = <T>(ruta: string, init?: RequestInit) => Promise<T>;

/** Error con el status y el código devueltos por la API (o generados por el cliente). */
export class ErrorApi extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ErrorApi";
    this.status = status;
    this.code = code;
  }
}

/** Código que indica que hay que volver al login: la sesión no se pudo renovar. */
export const SESION_EXPIRADA = "SESION_EXPIRADA";

interface Envelope {
  data?: unknown;
  meta?: unknown;
  error?: { code?: string; message?: string };
}

/** Construye un querystring omitiendo los valores vacíos o indefinidos. */
export function construirQuery(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  for (const [clave, valor] of Object.entries(params)) {
    if (valor === undefined || valor === "") {
      continue;
    }
    search.set(clave, String(valor));
  }
  const query = search.toString();
  return query ? `?${query}` : "";
}

function esCancelacion(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

export function crearClienteHttp(
  baseUrl: string,
  sesion: ProveedorSesion,
  fetchFn: typeof fetch = fetch,
): ClienteHttp {
  const base = baseUrl.replace(/\/+$/, "");

  async function enviar(ruta: string, init: RequestInit): Promise<Response> {
    const headers = new Headers(init.headers);
    const token = await sesion.tokenAcceso();
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
    // Solo con body: un GET con Content-Type JSON dispara un preflight CORS de más.
    if (init.body !== undefined && init.body !== null && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
    try {
      return await fetchFn(`${base}${ruta}`, { ...init, headers });
    } catch (error) {
      if (esCancelacion(error)) {
        throw error;
      }
      throw new ErrorApi(0, "SIN_CONEXION", "No se pudo conectar con el servidor.");
    }
  }

  return async function http<T>(ruta: string, init: RequestInit = {}): Promise<T> {
    let respuesta = await enviar(ruta, init);

    // El token pudo vencer con la app en segundo plano: se renueva una sola vez y se
    // reintenta. Si no alcanza, la UI debe mandar al login (foco de revisión 1).
    if (respuesta.status === 401) {
      const renovada = await sesion.renovar();
      if (!renovada) {
        throw new ErrorApi(401, SESION_EXPIRADA, "Tu sesión expiró. Inicia sesión de nuevo.");
      }
      respuesta = await enviar(ruta, init);
      if (respuesta.status === 401) {
        throw new ErrorApi(401, SESION_EXPIRADA, "Tu sesión expiró. Inicia sesión de nuevo.");
      }
    }

    if (respuesta.status === 204) {
      return null as T;
    }

    const cuerpo = (await respuesta.json().catch(() => null)) as Envelope | null;

    if (!respuesta.ok) {
      throw new ErrorApi(
        respuesta.status,
        cuerpo?.error?.code ?? "HTTP_ERROR",
        cuerpo?.error?.message ?? `La API respondió ${respuesta.status}`,
      );
    }

    if (cuerpo?.meta !== undefined) {
      return { items: cuerpo.data, meta: cuerpo.meta } as T;
    }
    return (cuerpo?.data ?? null) as T;
  };
}
