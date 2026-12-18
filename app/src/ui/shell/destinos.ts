/**
 * Destinos de la navegación principal (barra inferior y columna lateral): «Hoy», los
 * módulos, «Más», «Buscar» y «Cuenta», con el color que toma el indicador y el portal.
 */
import { appsOutline, personCircleOutline, searchOutline, sunnyOutline } from "ionicons/icons";

import { moduloDeRuta } from "../../modulos/registro";
import type { ModuloApp } from "../../modulos/tipos";

export interface Destino {
  id: string;
  nombre: string;
  icono: string;
  color: string;
  ruta: string;
}

/** Color neutro (del prototipo) para lo que no es un módulo: «Más», «Buscar», «Cuenta». */
const NEUTRO = "#C9D2FF";

export const DESTINO_HOY: Destino = {
  id: "hoy",
  nombre: "Hoy",
  icono: sunnyOutline,
  color: "var(--notas)",
  ruta: "/hoy",
};

export const DESTINO_MAS: Destino = {
  id: "mas",
  nombre: "Más",
  icono: appsOutline,
  color: NEUTRO,
  ruta: "/mas",
};

/** Llegan con la Tarea 10; el shell solo los muestra si el router ya tiene la ruta. */
export const DESTINO_BUSCAR: Destino = {
  id: "buscar",
  nombre: "Buscar",
  icono: searchOutline,
  color: NEUTRO,
  ruta: "/buscar",
};

export const DESTINO_CUENTA: Destino = {
  id: "cuenta",
  nombre: "Cuenta",
  icono: personCircleOutline,
  color: NEUTRO,
  ruta: "/cuenta",
};

const FIJOS = [DESTINO_HOY, DESTINO_MAS, DESTINO_BUSCAR, DESTINO_CUENTA];

export function destinoDeModulo(m: ModuloApp): Destino {
  return { id: m.id, nombre: m.nombre, icono: m.icono, color: m.color, ruta: `/${m.id}` };
}

/** Destino al que pertenece una ruta (`/tareas/3` → tareas), o `undefined` (acceso). */
export function destinoDeRuta(path: string, modulos: readonly ModuloApp[]): Destino | undefined {
  const modulo = moduloDeRuta(path, modulos);
  if (modulo) return destinoDeModulo(modulo);
  return FIJOS.find((d) => path === d.ruta || path.startsWith(`${d.ruta}/`));
}
