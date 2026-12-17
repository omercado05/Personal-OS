import { describe, expect, it } from "vitest";

import type { Dependencias } from "../../dependencias";
import type { MetricasDashboard } from "../../dominio/modelos";
import type { ContextoHoy, ModuloApp } from "../../modulos/tipos";
import {
  armarAnillos,
  fechaDeHoy,
  MENSAJE_ERROR_HOY,
  MENSAJE_SIN_CONEXION_HOY,
  mensajeDeErrorHoy,
  promedioCentro,
} from "./armar-hoy";

const ctx: ContextoHoy = {
  metricas: {} as MetricasDashboard,
  deps: {} as Dependencias,
};

function modulo(id: string, extra: Partial<ModuloApp> = {}): ModuloApp {
  return { id, nombre: id, color: `var(--${id})`, icono: "", rutas: [], ...extra };
}

describe("armarAnillos", () => {
  it("toma solo los módulos con anillo, en el orden del registro, y espera los asíncronos", async () => {
    const modulos = [
      modulo("a", { anillo: () => ({ valor: 0.25, etiqueta: "1 de 4" }) }),
      modulo("sin-anillo"),
      modulo("b", { anillo: async () => ({ valor: 0.5, etiqueta: "mitad" }) }),
      modulo("c", { anillo: () => ({ valor: 1, etiqueta: "todo" }) }),
    ];

    const anillos = await armarAnillos(modulos, ctx);

    expect(anillos).toEqual([
      { id: "a", color: "var(--a)", valor: 0.25, etiqueta: "1 de 4" },
      { id: "b", color: "var(--b)", valor: 0.5, etiqueta: "mitad" },
      { id: "c", color: "var(--c)", valor: 1, etiqueta: "todo" },
    ]);
  });

  it("si un módulo falla al calcular su anillo, lo deja vacío y no tumba a los demás", async () => {
    const modulos = [
      modulo("a", {
        anillo: () => {
          throw new Error("falta el bloque");
        },
      }),
      modulo("b", { anillo: async () => ({ valor: 0.5, etiqueta: "mitad" }) }),
    ];

    const anillos = await armarAnillos(modulos, ctx);

    expect(anillos.map((a) => [a.id, a.valor])).toEqual([
      ["a", 0],
      ["b", 0.5],
    ]);
    expect(anillos[0]?.etiqueta).toBe("Sin datos");
  });

  it("recorta valores fuera de 0..1 o que no son números", async () => {
    const modulos = [
      modulo("a", { anillo: () => ({ valor: 1.7, etiqueta: "" }) }),
      modulo("b", { anillo: () => ({ valor: Number.NaN, etiqueta: "" }) }),
    ];

    const anillos = await armarAnillos(modulos, ctx);

    expect(anillos.map((a) => a.valor)).toEqual([1, 0]);
  });
});

describe("promedioCentro", () => {
  it("promedia los valores en porcentaje redondeado", () => {
    const anillos = [0.25, 0.5, 1].map((valor, i) => ({
      id: String(i),
      color: "",
      valor,
      etiqueta: "",
    }));
    expect(promedioCentro(anillos)).toBe(58);
  });

  it("sin anillos devuelve 0", () => {
    expect(promedioCentro([])).toBe(0);
  });
});

describe("fechaDeHoy", () => {
  it("escribe el día de la semana y el mes en español, con mayúscula inicial", () => {
    // 17-12-2026 es jueves. Mediodía UTC para que caiga en el mismo día en cualquier zona.
    const fecha = new Date("2026-12-17T12:00:00Z");
    expect(fechaDeHoy(fecha, "UTC")).toBe("Jueves 17 de diciembre");
  });
});

describe("mensajeDeErrorHoy", () => {
  it("distingue la falta de conexión de los demás fallos", () => {
    expect(mensajeDeErrorHoy({ code: "SIN_CONEXION", status: 0 })).toBe(MENSAJE_SIN_CONEXION_HOY);
    expect(mensajeDeErrorHoy({ status: 500 })).toBe(MENSAJE_ERROR_HOY);
  });
});
