import { describe, expect, it } from "vitest";
import { anilloConocimiento, anilloProyectos, anilloTareas } from "./anillos.js";

describe("anilloTareas", () => {
  it("divide las completadas de hoy entre el total del día", () => {
    expect(anilloTareas({ pendientesHoy: 2, vencidas: 1, completadasHoy: 1 })).toEqual({
      valor: 0.25,
      completadas: 1,
      total: 4,
    });
  });

  it("sin tareas el anillo queda lleno", () => {
    expect(anilloTareas({ pendientesHoy: 0, vencidas: 0, completadasHoy: 0 })).toEqual({
      valor: 1,
      completadas: 0,
      total: 0,
    });
  });
});

describe("anilloProyectos", () => {
  it("sin tareas el anillo queda vacío", () => {
    expect(anilloProyectos({ completadas: 0, total: 0 }).valor).toBe(0);
  });

  it("divide las completadas entre el total", () => {
    expect(anilloProyectos({ completadas: 3, total: 4 })).toEqual({
      valor: 0.75,
      completadas: 3,
      total: 4,
    });
  });
});

describe("anilloConocimiento", () => {
  it("cuenta días distintos de los últimos 7 e ignora los más antiguos", () => {
    const ahora = new Date("2026-12-17T15:00:00.000Z");
    const fechas = [
      new Date("2026-12-17T10:00:00.000Z"),
      new Date("2026-12-17T12:00:00.000Z"),
      new Date("2026-12-15T10:00:00.000Z"),
      new Date("2026-12-11T10:00:00.000Z"),
      // Hace 8 días: fuera de la ventana.
      new Date("2026-12-09T10:00:00.000Z"),
    ];

    expect(anilloConocimiento(fechas, ahora, "UTC")).toEqual({ dias: 3, valor: 3 / 7 });
  });

  it("decide el día con la zona horaria del cliente", () => {
    // 18 dic 03:00Z = 17 dic 22:00 en Bogotá.
    const ahora = new Date("2026-12-18T03:00:00Z");
    const fechas = [new Date("2026-12-17T23:30:00-05:00")];

    expect(anilloConocimiento(fechas, ahora, "America/Bogota")).toEqual({
      dias: 1,
      valor: 1 / 7,
    });
  });

  it("sin fechas devuelve 0", () => {
    expect(anilloConocimiento([], new Date("2026-12-17T15:00:00.000Z"), "UTC")).toEqual({
      dias: 0,
      valor: 0,
    });
  });
});
