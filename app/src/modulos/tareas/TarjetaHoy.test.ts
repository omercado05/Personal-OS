import { flushPromises } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { configurarAnimaciones } from "../../ui/animacion/preferencia";
import { lista, montarEn, tareaDePrueba, tareasFalsas } from "./prueba-utiles";
import TarjetaHoy from "./TarjetaHoy.vue";

let desmontar: (() => void) | null = null;

beforeEach(() => {
  configurarAnimaciones({ reduceMovimiento: () => true, alCambiarReduccion: () => () => {} });
});
afterEach(() => {
  desmontar?.();
  document.body.innerHTML = "";
});

async function montar(tareas = tareasFalsas()) {
  const r = await montarEn(TarjetaHoy, "/hoy", { tareas });
  desmontar = () => r.envoltura.unmount();
  await flushPromises();
  return r;
}

describe("TarjetaHoy", () => {
  it("junta las de hoy y las vencidas sin repetir y permite completarlas", async () => {
    const tareas = tareasFalsas();
    const temprano = tareaDePrueba({ id: "1", dueAt: new Date(Date.now() - 3600e3).toISOString() });
    const tarde = tareaDePrueba({ id: "2", dueAt: new Date(Date.now() + 60e3).toISOString() });
    vi.mocked(tareas.listar).mockImplementation(async (p) =>
      p.overdue ? lista([temprano]) : lista([temprano, tarde]),
    );
    vi.mocked(tareas.alternar).mockResolvedValueOnce({ ...temprano, status: "COMPLETED" });
    const { envoltura } = await montar(tareas);

    expect(vi.mocked(tareas.listar).mock.calls.map((c) => c[0])).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ dueToday: true }),
        expect.objectContaining({ overdue: true }),
      ]),
    );
    expect(envoltura.findAll("[data-tarea]").map((f) => f.attributes("data-tarea"))).toEqual([
      "1",
      "2",
    ]);
    expect(envoltura.text()).toContain("0 de 2");

    await envoltura.get('[data-tarea="1"] button[role="checkbox"]').trigger("click");
    await flushPromises();
    expect(envoltura.text()).toContain("1 de 2");
    expect(envoltura.emitted("cambio")).toHaveLength(1);
  });

  it("sin tareas dice «Sin tareas para hoy.»", async () => {
    const { envoltura } = await montar(tareasFalsas([]));
    expect(envoltura.text()).toContain("Sin tareas para hoy.");
  });

  it("con error ofrece reintentar", async () => {
    const tareas = tareasFalsas([]);
    vi.mocked(tareas.listar).mockRejectedValueOnce(new Error("500"));
    const { envoltura } = await montar(tareas);
    expect(envoltura.text()).toContain("No se pudieron cargar las tareas.");
    await envoltura.get("button.reintentar").trigger("click");
    await flushPromises();
    expect(envoltura.text()).toContain("Sin tareas para hoy.");
  });
});
