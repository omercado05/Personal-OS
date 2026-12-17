import { describe, expect, it } from "vitest";

import { claveDia, diasDeSemana, rangoDelDia, rangoDeSemana } from "./semana";

describe("diasDeSemana", () => {
  it("devuelve de lunes a domingo de la semana actual y marca hoy", () => {
    const dias = diasDeSemana(new Date(2026, 11, 17));
    expect(dias).toHaveLength(7);
    expect(dias[0]).toMatchObject({ fecha: "2026-12-14", etiqueta: "lun", esHoy: false });
    expect(dias.map((d) => d.etiqueta)).toEqual(["lun", "mar", "mié", "jue", "vie", "sáb", "dom"]);
    expect(dias[3]).toMatchObject({ fecha: "2026-12-17", etiqueta: "jue", esHoy: true });
    expect(dias.filter((d) => d.esHoy)).toHaveLength(1);
  });

  it("en domingo, la semana es la que termina ese día", () => {
    const dias = diasDeSemana(new Date(2026, 11, 20, 22));
    expect(dias[0]!.fecha).toBe("2026-12-14");
    expect(dias[6]).toMatchObject({ fecha: "2026-12-20", esHoy: true });
  });

  it("cruza meses y años sin saltarse días", () => {
    const dias = diasDeSemana(new Date(2026, 11, 31));
    expect(dias.map((d) => d.fecha)).toEqual([
      "2026-12-28",
      "2026-12-29",
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
      "2027-01-03",
    ]);
  });
});

describe("rangos", () => {
  it("rangoDelDia va de las 00:00 a las 23:59:59.999 locales", () => {
    const { from, to } = rangoDelDia("2026-12-17");
    expect(new Date(from)).toEqual(new Date(2026, 11, 17, 0, 0, 0, 0));
    expect(new Date(to)).toEqual(new Date(2026, 11, 17, 23, 59, 59, 999));
  });

  it("rangoDeSemana cubre de lunes a domingo", () => {
    const { from, to } = rangoDeSemana(new Date(2026, 11, 17, 15));
    expect(new Date(from)).toEqual(new Date(2026, 11, 14));
    expect(new Date(to)).toEqual(new Date(2026, 11, 20, 23, 59, 59, 999));
  });

  it("claveDia usa la fecha local", () => {
    expect(claveDia(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
  });
});
