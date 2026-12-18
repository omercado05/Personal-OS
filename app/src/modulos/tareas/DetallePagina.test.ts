import { IonAlert } from "@ionic/vue";
import { flushPromises } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { configurarAnimaciones } from "../../ui/animacion/preferencia";
import DetallePagina from "./DetallePagina.vue";
import { montarEn, tareaDePrueba, tareasFalsas } from "./prueba-utiles";

const RUTAS = [{ path: "/tareas/:id", component: DetallePagina }];
let desmontar: (() => void) | null = null;

beforeEach(() => {
  configurarAnimaciones({ reduceMovimiento: () => true, alCambiarReduccion: () => () => {} });
});
afterEach(() => {
  desmontar?.();
  document.body.innerHTML = "";
});

async function montar(tareas = tareasFalsas()) {
  const r = await montarEn(DetallePagina, "/tareas/7", { tareas }, RUTAS);
  desmontar = () => r.envoltura.unmount();
  await flushPromises();
  return r;
}

describe("DetallePagina", () => {
  it("muestra título, prioridad, proyecto enlazado y la descripción con sus saltos", async () => {
    const tareas = tareasFalsas([
      tareaDePrueba({
        priority: "HIGH",
        description: "Línea 1\nLínea 2",
        project: { id: "3", name: "Personal OS" },
      }),
    ]);
    const { envoltura } = await montar(tareas);
    expect(tareas.obtener).toHaveBeenCalledWith("7");
    expect(envoltura.get("h1").text()).toBe("Repasar autómatas");
    expect(envoltura.text()).toContain("Alta");
    expect(envoltura.get('a[href="/proyectos/3"]').text()).toBe("Personal OS");
    expect(envoltura.get(".detalle__descripcion").element.textContent).toBe("Línea 1\nLínea 2");
    expect(envoltura.find('a[href="/tareas/7/editar"]').exists()).toBe(true);
  });

  it("borrar con confirmación llama a la API y vuelve a la lista", async () => {
    const tareas = tareasFalsas([tareaDePrueba()]);
    const { envoltura, router } = await montar(tareas);
    await envoltura
      .findAll("button")
      .find((b) => b.text() === "Borrar")!
      .trigger("click");
    expect(envoltura.getComponent(IonAlert).props("isOpen")).toBe(true);

    const botones = envoltura.getComponent(IonAlert).props("buttons") as {
      text: string;
      handler?: () => void;
    }[];
    botones.find((b) => b.text === "Borrar")!.handler!();
    await flushPromises();

    expect(tareas.borrar).toHaveBeenCalledWith("7");
    expect(router.currentRoute.value.path).toBe("/tareas");
  });

  it("si la tarea no existe lo dice y ofrece volver a la lista", async () => {
    const tareas = tareasFalsas();
    vi.mocked(tareas.obtener).mockRejectedValueOnce({ status: 404, code: "NOT_FOUND" });
    const { envoltura } = await montar(tareas);
    expect(envoltura.text()).toContain("Esta tarea ya no existe.");
    expect(envoltura.find('a[href="/tareas"]').exists()).toBe(true);
  });

  it("la casilla completa la tarea", async () => {
    const tareas = tareasFalsas([tareaDePrueba()]);
    const { envoltura } = await montar(tareas);
    await envoltura.get('button[role="checkbox"]').trigger("click");
    await flushPromises();
    expect(tareas.alternar).toHaveBeenCalledWith("7");
    expect(envoltura.text()).toContain("Completada");
  });
});
