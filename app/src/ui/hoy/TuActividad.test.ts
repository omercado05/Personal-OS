import { mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { MetricasDashboard } from "../../dominio/modelos";
import { configurarAnimaciones } from "../animacion/preferencia";
import TuActividad from "./TuActividad.vue";

function metricas(parcial: Partial<MetricasDashboard> = {}): MetricasDashboard {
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

beforeEach(() => {
  configurarAnimaciones({ reduceMovimiento: () => true });
  // jsdom no tiene canvas: sin contexto 2D el componente no crea los gráficos.
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
});

afterEach(() => vi.restoreAllMocks());

describe("TuActividad", () => {
  it("sin datos muestra un aviso en lugar de gráficos vacíos", () => {
    const envoltura = mount(TuActividad, { props: { metricas: metricas() } });
    expect(envoltura.text()).toContain("Aún no hay actividad para graficar");
    expect(envoltura.find("canvas").exists()).toBe(false);
  });

  it("describe cada gráfico en texto para los lectores de pantalla", () => {
    const envoltura = mount(TuActividad, {
      props: {
        metricas: metricas({
          knowledgeByCategory: [{ category: "Linux", count: 3 }],
          projectsByStatus: [{ status: "in_progress", count: 2 }],
          activity: [{ month: "2026-12", knowledge: 4, projects: 1 }],
        }),
      },
    });

    const resumenes = envoltura.findAll("canvas").map((c) => c.attributes("aria-label"));
    expect(resumenes).toEqual([
      "Entradas por categoría. Linux: 3.",
      "Proyectos por estado. En progreso: 2.",
      "Actividad de los últimos meses. dic: 4 entradas y 1 proyecto.",
    ]);
    expect(envoltura.findAll("figcaption").map((f) => f.text())).toEqual([
      "Entradas por categoría",
      "Proyectos por estado",
      "Últimos 6 meses",
    ]);
  });
});
