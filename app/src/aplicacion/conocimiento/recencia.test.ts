import { describe, expect, it } from "vitest";

import { agruparPorRecencia } from "./recencia";

interface Item {
  id: string;
  fecha: string;
}

/** Fecha en hora local, para que el test no dependa de la zona de la máquina. */
function local(anio: number, mes: number, dia: number, hora = 12): string {
  return new Date(anio, mes - 1, dia, hora).toISOString();
}

// 17 de diciembre de 2026 a mediodía local. Es jueves (el plan dice «miércoles», pero el
// calendario manda): la semana empezó el lunes 14.
const AHORA = new Date(2026, 11, 17, 12);

describe("agruparPorRecencia", () => {
  it("reparte en «Hoy», «Esta semana», «Este mes» y «Antes» (la semana empieza el lunes)", () => {
    const items: Item[] = [
      { id: "hoy", fecha: local(2026, 12, 17, 9) },
      { id: "martes-15", fecha: local(2026, 12, 15) },
      { id: "lunes-14", fecha: local(2026, 12, 14, 0) },
      { id: "domingo-13", fecha: local(2026, 12, 13, 23) },
      { id: "primero", fecha: local(2026, 12, 1, 0) },
      { id: "noviembre", fecha: local(2026, 11, 30, 23) },
    ];

    const grupos = agruparPorRecencia(items, (i) => i.fecha, AHORA);

    expect(grupos.map((g) => [g.etiqueta, g.items.map((i) => i.id)])).toEqual([
      ["Hoy", ["hoy"]],
      ["Esta semana", ["martes-15", "lunes-14"]],
      ["Este mes", ["domingo-13", "primero"]],
      ["Antes", ["noviembre"]],
    ]);
    expect(grupos.map((g) => g.clave)).toEqual(["hoy", "semana", "mes", "antes"]);
  });

  it("omite los grupos vacíos y conserva el orden de llegada dentro de cada grupo", () => {
    const items: Item[] = [
      { id: "b", fecha: local(2026, 11, 2) },
      { id: "a", fecha: local(2026, 10, 1) },
    ];
    const grupos = agruparPorRecencia(items, (i) => i.fecha, AHORA);
    expect(grupos).toHaveLength(1);
    expect(grupos[0]).toMatchObject({ clave: "antes", etiqueta: "Antes" });
    expect(grupos[0]?.items.map((i) => i.id)).toEqual(["b", "a"]);
  });

  it("una fecha futura (desfase de reloj) cuenta como «Hoy»", () => {
    const grupos = agruparPorRecencia(
      [{ id: "futuro", fecha: local(2026, 12, 18, 10) }],
      (i) => i.fecha,
      AHORA,
    );
    expect(grupos[0]?.etiqueta).toBe("Hoy");
  });

  it("si el mes empezó a mitad de semana, los días de la semana anteriores al 1 van a «Esta semana»", () => {
    // Jueves 3 de diciembre: la semana empezó el lunes 30 de noviembre.
    const ahora = new Date(2026, 11, 3, 12);
    const grupos = agruparPorRecencia(
      [{ id: "lunes-30", fecha: local(2026, 11, 30) }],
      (i) => i.fecha,
      ahora,
    );
    expect(grupos[0]?.etiqueta).toBe("Esta semana");
  });

  it("sin elementos devuelve una lista vacía", () => {
    expect(agruparPorRecencia([], (i: Item) => i.fecha, AHORA)).toEqual([]);
  });
});
