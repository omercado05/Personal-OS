/**
 * Agrupación de las notas por recencia (porta `groupByRecency` de `frontend/lib/timeline.ts`).
 *
 * Todo se calcula en hora local: la semana empieza el lunes y el mes el día 1. Si el mes
 * empezó a mitad de semana, los días de esta semana del mes anterior siguen siendo «Esta
 * semana»: se mira primero la semana y luego el mes.
 */

export type ClaveRecencia = "hoy" | "semana" | "mes" | "antes";

export interface GrupoRecencia<T> {
  clave: ClaveRecencia;
  etiqueta: string;
  items: T[];
}

const GRUPOS: readonly { clave: ClaveRecencia; etiqueta: string }[] = [
  { clave: "hoy", etiqueta: "Hoy" },
  { clave: "semana", etiqueta: "Esta semana" },
  { clave: "mes", etiqueta: "Este mes" },
  { clave: "antes", etiqueta: "Antes" },
];

/** Reparte los elementos en los grupos (en ese orden), conserva su orden y omite los vacíos. */
export function agruparPorRecencia<T>(
  items: readonly T[],
  fecha: (item: T) => string,
  ahora: Date = new Date(),
): GrupoRecencia<T>[] {
  const hoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
  const diasDesdeLunes = (hoy.getDay() + 6) % 7;
  const lunes = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - diasDesdeLunes);
  const primeroDeMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);

  const clasificar = (item: T): ClaveRecencia => {
    const valor = new Date(fecha(item));
    // Incluye fechas futuras: un reloj del servidor algo adelantado no debe dar «Antes».
    if (valor >= hoy) return "hoy";
    if (valor >= lunes) return "semana";
    if (valor >= primeroDeMes) return "mes";
    return "antes";
  };

  const cubetas = new Map<ClaveRecencia, T[]>(GRUPOS.map((g) => [g.clave, []]));
  for (const item of items) cubetas.get(clasificar(item))?.push(item);

  return GRUPOS.map((g) => ({ ...g, items: cubetas.get(g.clave) ?? [] })).filter(
    (g) => g.items.length > 0,
  );
}
