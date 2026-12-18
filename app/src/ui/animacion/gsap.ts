/**
 * Punto único de entrada a GSAP: los componentes importan de aquí y no de "gsap"
 * directamente, para que las duraciones y curvas de «Órbita» vivan en un solo sitio.
 *
 * Regla de rendimiento: solo se animan `transform`, `opacity`, `clip-path` y
 * `stroke-dashoffset` (más el `filter` del desenfoque de entrada, solo en «completas»).
 */
import { gsap } from "gsap";

import type { NivelAnimacion } from "./preferencia";

export { gsap };

/** Curvas tomadas del prototipo (cubic-bezier) traducidas a las de GSAP. */
export const CURVAS = {
  /** cubic-bezier(.2,.8,.2,1): salida rápida y frenado largo (anillos, entradas). */
  salida: "expo.out",
  /** Desaceleración cúbica del contador. */
  cubica: "power3.out",
  /** cubic-bezier(.6,0,.4,1) del portal. */
  portal: "power2.inOut",
  /** Rebote del indicador de la barra. */
  rebote: "back.out(2.2)",
} as const;

/** Duraciones en segundos por nivel. `0` significa «aplicar sin animar». */
export const DURACIONES = {
  anillo: { completas: 1.1, suaves: 0.4, minimas: 0 },
  contador: { completas: 0.9, suaves: 0.9, minimas: 0 },
  portal: { completas: 0.38, suaves: 0.38, minimas: 0 },
  portalSalida: { completas: 0.32, suaves: 0.32, minimas: 0 },
  entrada: { completas: 0.55, suaves: 0.55, minimas: 0.15 },
  escalon: { completas: 0.05, suaves: 0.05, minimas: 0 },
  marca: { completas: 0.35, suaves: 0.35, minimas: 0 },
  /** Salto del indicador de la barra inferior (con `CURVAS.rebote`). */
  indicador: { completas: 0.45, suaves: 0.45, minimas: 0 },
} as const satisfies Record<string, Record<NivelAnimacion, number>>;

export function duracion(pieza: keyof typeof DURACIONES, nivel: NivelAnimacion): number {
  return DURACIONES[pieza][nivel];
}

/** Longitud del contorno de un círculo; base del `stroke-dasharray` de los anillos. */
export function circunferencia(radio: number): number {
  return 2 * Math.PI * radio;
}

/** Offset del trazo para un valor entre 0 y 1 (se recorta a ese rango). */
export function offsetParaValor(radio: number, valor: number): number {
  const v = Math.min(1, Math.max(0, Number.isFinite(valor) ? valor : 0));
  return circunferencia(radio) * (1 - v);
}

/**
 * Anima (o fija, si la duración es 0) el `stroke-dashoffset` de un trazo SVG.
 * Mata cualquier tween previo sobre el mismo elemento para que no se peleen.
 */
export function animarTrazo(
  el: SVGElement,
  offset: number,
  segundos: number,
  curva: string = CURVAS.salida,
): gsap.core.Tween | null {
  gsap.killTweensOf(el, "strokeDashoffset");
  if (segundos <= 0) {
    gsap.set(el, { strokeDashoffset: offset });
    return null;
  }
  return gsap.to(el, { strokeDashoffset: offset, duration: segundos, ease: curva });
}
