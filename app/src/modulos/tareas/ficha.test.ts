import { describe, expect, it } from "vitest";
import { createMemoryHistory } from "vue-router";

import type { Dependencias } from "../../dependencias";
import type { MetricasDashboard } from "../../dominio/modelos";
import { crearRouter } from "../../router";
import { MODULOS } from "../registro";
import { fichaTareas } from "./ficha";
import TarjetaHoy from "./TarjetaHoy.vue";

describe("fichaTareas", () => {
  it("declara sus rutas bajo /tareas y el router las resuelve", () => {
    const router = crearRouter(MODULOS, () => true, createMemoryHistory());
    expect(router.resolve("/tareas").name).toBe("tareas");
    expect(router.resolve("/tareas/nueva").name).toBe("tareas-nueva");
    expect(router.resolve("/tareas/42").name).toBe("tarea");
    expect(router.resolve("/tareas/42/editar").name).toBe("tarea-editar");
  });

  it("toma el anillo de las métricas y aporta su tarjeta y su filtro de búsqueda", async () => {
    const metricas = {
      anillos: { tareas: { valor: 0.5, completadas: 2, total: 4 } },
    } as MetricasDashboard;
    const anillo = await fichaTareas.anillo!({ metricas, deps: {} as Dependencias });
    expect(anillo).toEqual({ valor: 0.5, etiqueta: "2 de 4 hoy" });
    expect(fichaTareas.tarjetaHoy).toBe(TarjetaHoy);
    expect(fichaTareas.busqueda).toEqual({ tipo: "tasks", etiqueta: "Tareas" });
  });
});
