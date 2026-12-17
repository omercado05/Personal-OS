/**
 * Módulos fijados en la barra inferior (hasta 3), guardados en Preferencias.
 *
 * Lo guardado puede venir de una versión vieja de la app (un módulo que ya no existe) o
 * estar corrupto, así que siempre pasa por `resolverFijados` (foco de revisión 4).
 */
import { readonly, ref, type Ref } from "vue";

import {
  almacenPreferencias,
  type AlmacenClaveValor,
} from "../../infraestructura/almacen-preferencias";
import { MODULOS } from "../../modulos/registro";
import type { ModuloApp } from "../../modulos/tipos";

export const CLAVE_FIJADOS = "modulos-fijados";
export const MAX_FIJADOS = 3;
export const FIJADOS_POR_DEFECTO: readonly string[] = ["tareas", "proyectos", "conocimiento"];

/**
 * Deja solo ids de módulos existentes, sin repetir y como máximo 3; si faltan, completa con
 * los de por defecto y, si aun así faltan (un id por defecto se retiró), con el resto de
 * módulos en orden del registro.
 */
export function resolverFijados(
  guardados: unknown,
  modulos: readonly ModuloApp[],
  porDefecto: readonly string[] = FIJADOS_POR_DEFECTO,
): string[] {
  const existentes = new Set(modulos.map((m) => m.id));
  const candidatos = [
    ...(Array.isArray(guardados) ? guardados : []),
    ...porDefecto,
    ...modulos.map((m) => m.id),
  ];
  const resultado: string[] = [];
  for (const id of candidatos) {
    if (resultado.length === MAX_FIJADOS) break;
    if (typeof id === "string" && existentes.has(id) && !resultado.includes(id)) {
      resultado.push(id);
    }
  }
  return resultado;
}

function leerJson(texto: string | null): unknown {
  if (texto === null) return null;
  try {
    return JSON.parse(texto);
  } catch {
    return null;
  }
}

export interface ModulosFijados {
  /** Ids fijados, siempre válidos. */
  ids: Readonly<Ref<readonly string[]>>;
  /** Lee Preferencias; lo inválido se descarta en silencio. */
  cargar(): Promise<void>;
  /** Fija un módulo; con 3 fijados reemplaza al último. Ids desconocidos se ignoran. */
  fijar(id: string): Promise<void>;
}

export function crearModulosFijados(
  almacen: AlmacenClaveValor,
  modulos: readonly ModuloApp[],
): ModulosFijados {
  const ids = ref<string[]>(resolverFijados(null, modulos));
  // Sube con cada `fijar` para que una lectura lenta no pise lo que el usuario acaba de elegir.
  let version = 0;

  return {
    ids: readonly(ids),

    async cargar() {
      const inicio = version;
      let guardado: string | null = null;
      try {
        guardado = await almacen.getItem(CLAVE_FIJADOS);
      } catch {
        // Sin Preferencias legibles se quedan los de por defecto.
      }
      if (version === inicio) ids.value = resolverFijados(leerJson(guardado), modulos);
    },

    async fijar(id) {
      if (!modulos.some((m) => m.id === id) || ids.value.includes(id)) return;
      version += 1;
      const nuevos =
        ids.value.length < MAX_FIJADOS ? [...ids.value, id] : [...ids.value.slice(0, -1), id];
      ids.value = resolverFijados(nuevos, modulos);
      try {
        await almacen.setItem(CLAVE_FIJADOS, JSON.stringify(ids.value));
      } catch {
        // Si no se puede guardar, el cambio vale para esta sesión.
      }
    },
  };
}

let compartido: ModulosFijados | null = null;

/**
 * Estado compartido entre la barra inferior y «Más». Se crea y se carga la primera vez que
 * se pide.
 */
export function useModulosFijados(): ModulosFijados {
  if (!compartido) {
    compartido = crearModulosFijados(almacenPreferencias, MODULOS);
    void compartido.cargar();
  }
  return compartido;
}
