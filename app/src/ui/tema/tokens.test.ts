import { describe, expect, it } from "vitest";

import { MODULO_COLORES_RESERVADOS } from "./colores";
import { contraste } from "./contraste";

const PANEL = "#10173A";

describe("tokens «Órbita»", () => {
  it.each([
    ["#E6ECFF"],
    ["#8D97C7"],
    ["#FFB547"],
    ["#4DE3C1"],
    ["#8B7CFF"],
    ["#FF5C7A"],
    ...MODULO_COLORES_RESERVADOS.map((c) => [c]),
  ])("%s tiene contraste AA (≥ 4.5) sobre --panel", (color) => {
    expect(contraste(color, PANEL)).toBeGreaterThanOrEqual(4.5);
  });

  it("reserva tres colores para módulos futuros", () => {
    expect(MODULO_COLORES_RESERVADOS).toHaveLength(3);
  });
});

describe("contraste", () => {
  it("da 21 entre blanco y negro, en cualquier orden", () => {
    expect(contraste("#FFFFFF", "#000000")).toBeCloseTo(21, 5);
    expect(contraste("#000000", "#FFFFFF")).toBeCloseTo(21, 5);
  });

  it("da 1 entre un color y él mismo", () => {
    expect(contraste("#8B7CFF", "#8b7cff")).toBe(1);
  });

  it("acepta la forma corta #RGB", () => {
    expect(contraste("#FFF", "#000")).toBeCloseTo(21, 5);
  });

  it("rechaza un color que no es hex", () => {
    expect(() => contraste("rojo", "#000000")).toThrow();
  });
});
