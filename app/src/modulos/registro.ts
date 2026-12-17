/**
 * Registro de módulos: la lista única de la que salen el router, la barra inferior, «Más»,
 * la columna lateral, «Hoy» y los filtros de la búsqueda.
 *
 * Agregar un módulo = crear `modulos/<id>/ficha.ts` y sumarlo a `MODULOS`.
 */
import type { RouteRecordRaw } from "vue-router";

import { fichaConocimiento } from "./conocimiento/ficha";
import { fichaProyectos } from "./proyectos/ficha";
import { fichaTareas } from "./tareas/ficha";
import type { ModuloApp } from "./tipos";

export const MODULOS: readonly ModuloApp[] = Object.freeze([
  fichaTareas,
  fichaProyectos,
  fichaConocimiento,
]);

/** `/tareas` y `/tareas/...` pertenecen a `tareas`; `/tareasx` no. */
function esDelModulo(path: string, id: string): boolean {
  return path === `/${id}` || path.startsWith(`/${id}/`);
}

/** Recorre las rutas con sus hijas, resolviendo los paths relativos de las anidadas. */
function* recorrer(
  rutas: readonly RouteRecordRaw[],
  base = "",
): Generator<{
  path: string;
  name: RouteRecordRaw["name"];
}> {
  for (const ruta of rutas) {
    const path = ruta.path.startsWith("/")
      ? ruta.path
      : `${base.replace(/\/$/, "")}/${ruta.path}`.replace(/\/$/, "") || "/";
    yield { path, name: ruta.name };
    if (ruta.children) yield* recorrer(ruta.children, path);
  }
}

/**
 * Comprueba el registro al arrancar: un error aquí es de programación y conviene que la app
 * no llegue a montarse, en vez de que un módulo pise las rutas de otro.
 */
export function validarRegistro(modulos: readonly ModuloApp[]): void {
  const ids = new Set<string>();
  const nombres = new Set<RouteRecordRaw["name"]>();
  for (const modulo of modulos) {
    if (!/^[a-z0-9-]+$/.test(modulo.id)) {
      throw new Error(`Módulo con id inválido «${modulo.id}»: usa minúsculas, números y guiones.`);
    }
    if (ids.has(modulo.id)) throw new Error(`Hay dos módulos con el id «${modulo.id}».`);
    ids.add(modulo.id);
    for (const { path, name } of recorrer(modulo.rutas)) {
      if (!esDelModulo(path, modulo.id)) {
        throw new Error(`La ruta «${path}» del módulo «${modulo.id}» debe ir bajo /${modulo.id}.`);
      }
      if (name !== undefined) {
        if (nombres.has(name)) throw new Error(`Hay dos rutas con el nombre «${String(name)}».`);
        nombres.add(name);
      }
    }
  }
}

/** Módulo dueño de una ruta, para pintar el color activo de la barra y del portal. */
export function moduloDeRuta(path: string, modulos: readonly ModuloApp[]): ModuloApp | undefined {
  return modulos.find((m) => esDelModulo(path, m.id));
}
