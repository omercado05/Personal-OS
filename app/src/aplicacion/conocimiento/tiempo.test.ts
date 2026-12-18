import { describe, expect, it } from "vitest";

import { haceCuanto } from "./tiempo";

// Jueves 17 de diciembre de 2026, 12:00 local (la semana empezó el lunes 14).
const AHORA = new Date(2026, 11, 17, 12);

function local(mes: number, dia: number, hora = 12, minuto = 0): string {
  return new Date(2026, mes - 1, dia, hora, minuto).toISOString();
}

describe("haceCuanto", () => {
  it("menos de un minuto (o en el futuro) es «hace un momento»", () => {
    expect(haceCuanto(new Date(AHORA.getTime() - 20_000).toISOString(), AHORA)).toBe(
      "hace un momento",
    );
    expect(haceCuanto(local(12, 17, 13), AHORA)).toBe("hace un momento");
  });

  it("dentro de la hora cuenta minutos y dentro del día cuenta horas", () => {
    expect(haceCuanto(local(12, 17, 11, 15), AHORA)).toBe("hace 45 min");
    expect(haceCuanto(local(12, 17, 11, 59), AHORA)).toBe("hace 1 min");
    expect(haceCuanto(local(12, 17, 10), AHORA)).toBe("hace 2 h");
  });

  it("el día anterior es «ayer», aunque hayan pasado menos de 24 h", () => {
    expect(haceCuanto(local(12, 16, 23), AHORA)).toBe("ayer");
    expect(haceCuanto(local(12, 16, 8), AHORA)).toBe("ayer");
  });

  it("dentro de la semana da el día y, antes, la fecha corta", () => {
    expect(haceCuanto(local(12, 14), AHORA)).toBe("lunes");
    expect(haceCuanto(local(12, 13), AHORA)).toBe("13 dic");
    expect(haceCuanto(local(12, 1), AHORA)).toBe("1 dic");
    expect(haceCuanto(new Date(2025, 10, 30, 12).toISOString(), AHORA)).toBe("30 nov 2025");
  });
});
