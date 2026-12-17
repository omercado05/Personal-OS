import { describe, expect, it } from "vitest";

import { estaVencida, inputLocalAIso, isoAInputLocal } from "./fechas";

describe("fechas del formulario", () => {
  it("isoAInputLocal convierte un instante a hora local para datetime-local", () => {
    const iso = new Date(2026, 11, 17, 23, 30).toISOString();
    expect(isoAInputLocal(iso)).toBe("2026-12-17T23:30");
  });

  it("isoAInputLocal sin fecha devuelve vacío", () => {
    expect(isoAInputLocal(null)).toBe("");
    expect(isoAInputLocal(undefined)).toBe("");
  });

  it("inputLocalAIso hace el camino de vuelta y vacío es null", () => {
    expect(inputLocalAIso("2026-12-17T23:30")).toBe(new Date(2026, 11, 17, 23, 30).toISOString());
    expect(inputLocalAIso("")).toBeNull();
    expect(inputLocalAIso(null)).toBeNull();
  });

  it("inputLocalAIso con un valor inválido devuelve null en vez de lanzar", () => {
    expect(inputLocalAIso("no es fecha")).toBeNull();
  });
});

describe("estaVencida", () => {
  const ahora = new Date(2026, 11, 17, 12);
  it("solo las pendientes con fecha pasada", () => {
    const antes = new Date(2026, 11, 17, 11).toISOString();
    const despues = new Date(2026, 11, 17, 13).toISOString();
    expect(estaVencida({ status: "PENDING", dueAt: antes }, ahora)).toBe(true);
    expect(estaVencida({ status: "PENDING", dueAt: despues }, ahora)).toBe(false);
    expect(estaVencida({ status: "COMPLETED", dueAt: antes }, ahora)).toBe(false);
    expect(estaVencida({ status: "PENDING", dueAt: null }, ahora)).toBe(false);
  });
});
