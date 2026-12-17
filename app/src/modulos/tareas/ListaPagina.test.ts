import { IonToast } from "@ionic/vue";
import { flushPromises } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { configurarAnimaciones } from "../../ui/animacion/preferencia";
import ListaPagina from "./ListaPagina.vue";
import { montarEn, tareaDePrueba, tareasFalsas } from "./prueba-utiles";

let desmontar: (() => void) | null = null;

beforeEach(() => {
  configurarAnimaciones({ reduceMovimiento: () => true, alCambiarReduccion: () => () => {} });
});

afterEach(() => {
  desmontar?.();
  desmontar = null;
  document.body.innerHTML = "";
  vi.useRealTimers();
});

async function montar(tareas = tareasFalsas([tareaDePrueba()])) {
  const { envoltura, router } = await montarEn(ListaPagina, "/tareas", { tareas });
  desmontar = () => envoltura.unmount();
  await flushPromises();
  return { envoltura, router, tareas };
}

describe("ListaPagina", () => {
  it("al tocar la casilla de una pendiente llama a alternar(id) y el ítem pasa a «hecha»", async () => {
    const { envoltura, tareas } = await montar();
    const item = envoltura.get('[data-tarea="7"]');
    expect(item.classes()).not.toContain("hecha");

    await item.get('button[role="checkbox"]').trigger("click");
    await flushPromises();

    expect(tareas.alternar).toHaveBeenCalledWith("7");
    expect(envoltura.get('[data-tarea="7"]').classes()).toContain("hecha");
    expect(
      envoltura.get('[data-tarea="7"] button[role="checkbox"]').attributes("aria-checked"),
    ).toBe("true");
  });

  it("si alternar falla, la casilla vuelve a pendiente y avisa", async () => {
    const tareas = tareasFalsas([tareaDePrueba()]);
    vi.mocked(tareas.alternar).mockRejectedValueOnce({ status: 0, code: "SIN_CONEXION" });
    const { envoltura } = await montar(tareas);

    await envoltura.get('button[role="checkbox"]').trigger("click");
    await flushPromises();

    expect(envoltura.get('[data-tarea="7"]').classes()).not.toContain("hecha");
    expect(envoltura.getComponent(IonToast).props("message")).toContain("Sin conexión");
  });

  it("muestra los grupos con sus cabeceras", async () => {
    const ayer = new Date();
    ayer.setDate(ayer.getDate() - 1);
    const { envoltura } = await montar(
      tareasFalsas([
        tareaDePrueba({ id: "1", dueAt: ayer.toISOString() }),
        tareaDePrueba({ id: "2", dueAt: null }),
      ]),
    );
    expect(envoltura.findAll("h2.grupo__titulo").map((h) => h.text())).toEqual([
      "Vencidas",
      "Sin fecha",
    ]);
  });

  it("con error de carga ofrece reintentar", async () => {
    const tareas = tareasFalsas();
    vi.mocked(tareas.listar).mockRejectedValueOnce(new Error("500"));
    const { envoltura } = await montar(tareas);

    expect(envoltura.text()).toContain("No se pudieron cargar las tareas.");
    await envoltura.get("button.reintentar").trigger("click");
    await flushPromises();
    expect(tareas.listar).toHaveBeenCalledTimes(2);
    expect(envoltura.text()).not.toContain("No se pudieron cargar las tareas.");
  });

  it("sin tareas muestra el estado vacío con la acción de crear", async () => {
    const { envoltura } = await montar(tareasFalsas([]));
    expect(envoltura.text()).toContain("Aún no tienes tareas.");
    expect(envoltura.find('a[href="/tareas/nueva"]').exists()).toBe(true);
  });

  it("tocar un día filtra con from/to y volver a tocarlo quita el filtro", async () => {
    const { envoltura, tareas } = await montar();
    const dia = envoltura.findAll(".tira__dia")[2]!;

    await dia.trigger("click");
    await flushPromises();
    const conFiltro = vi.mocked(tareas.listar).mock.calls.at(-1)![0];
    expect(conFiltro.from).toEqual(expect.any(String));
    expect(conFiltro.to).toEqual(expect.any(String));
    expect(envoltura.findAll(".tira__dia")[2]!.attributes("aria-pressed")).toBe("true");

    await envoltura.findAll(".tira__dia")[2]!.trigger("click");
    await flushPromises();
    const sinFiltro = vi.mocked(tareas.listar).mock.calls.at(-1)![0];
    expect(sinFiltro.from).toBeUndefined();
    expect(sinFiltro.to).toBeUndefined();
  });

  it("el filtro de prioridad viaja a la API", async () => {
    const { envoltura, tareas } = await montar();
    const alta = envoltura.findAll(".filtro").find((b) => b.text() === "Alta")!;
    await alta.trigger("click");
    await flushPromises();
    expect(vi.mocked(tareas.listar).mock.calls.at(-1)![0].priority).toBe("HIGH");
  });
});
