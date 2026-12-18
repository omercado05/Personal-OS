import { describe, expect, it } from "vitest";

import type { MetricasDashboard } from "../../dominio/modelos";
import { prepararActividad } from "./actividad";

function metricas(parcial: Partial<MetricasDashboard>): MetricasDashboard {
  return {
    totals: { knowledge: 0, projects: 0, tags: 0, categories: 0 },
    knowledgeByCategory: [],
    projectsByStatus: [],
    activity: [],
    tasksDueToday: 0,
    tasksOverdue: 0,
    anillos: {
      tareas: { valor: 1, completadas: 0, total: 0 },
      proyectos: { valor: 0, completadas: 0, total: 0 },
      conocimiento: { valor: 0, dias: 0 },
    },
    ...parcial,
  };
}

describe("prepararActividad", () => {
  it("traduce las categorías y las ordena de mayor a menor", () => {
    const { categorias } = prepararActividad(
      metricas({
        knowledgeByCategory: [
          { category: "Linux", count: 2 },
          { category: "Programming", count: 5 },
          { category: "Rara", count: 1 },
        ],
      }),
    );
    expect(categorias).toEqual([
      { etiqueta: "Programación", valor: 5 },
      { etiqueta: "Linux", valor: 2 },
      { etiqueta: "Rara", valor: 1 },
    ]);
  });

  it("traduce los estados, deja fuera los que están en 0 y conserva el orden del dominio", () => {
    const { estados } = prepararActividad(
      metricas({
        projectsByStatus: [
          { status: "completed", count: 3 },
          { status: "idea", count: 0 },
          { status: "in_progress", count: 2 },
        ],
      }),
    );
    expect(estados.map((e) => [e.clave, e.etiqueta, e.valor])).toEqual([
      ["in_progress", "En progreso", 2],
      ["completed", "Completado", 3],
    ]);
  });

  it("se queda con los últimos 6 meses, con el mes abreviado en español", () => {
    const meses = ["05", "06", "07", "08", "09", "10", "11", "12"].map((m, i) => ({
      month: `2026-${m}`,
      knowledge: i,
      projects: 1,
    }));
    const { meses: resultado } = prepararActividad(metricas({ activity: meses }));
    expect(resultado.map((m) => m.etiqueta)).toEqual(["jul", "ago", "sep", "oct", "nov", "dic"]);
    expect(resultado.at(-1)).toMatchObject({ entradas: 7, proyectos: 1 });
  });

  it("marca si no hay nada que graficar", () => {
    expect(prepararActividad(metricas({})).vacia).toBe(true);
    expect(
      prepararActividad(metricas({ knowledgeByCategory: [{ category: "Linux", count: 1 }] })).vacia,
    ).toBe(false);
  });
});
