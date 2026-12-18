import { flushPromises } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";

import FormularioPagina from "./FormularioPagina.vue";
import { montarEn, proyectosFalsos, tareaDePrueba, tareasFalsas } from "./prueba-utiles";

const RUTAS = [
  { path: "/tareas/nueva", component: FormularioPagina },
  { path: "/tareas/:id/editar", component: FormularioPagina },
];
let desmontar: (() => void) | null = null;

afterEach(() => {
  desmontar?.();
  document.body.innerHTML = "";
});

async function montar(ruta: string, tareas = tareasFalsas()) {
  const proyectos = proyectosFalsos();
  const r = await montarEn(FormularioPagina, ruta, { tareas, proyectos }, RUTAS);
  desmontar = () => r.envoltura.unmount();
  await flushPromises();
  return { ...r, tareas, proyectos };
}

describe("FormularioPagina", () => {
  it("no guarda sin título y lo explica junto al campo", async () => {
    const { envoltura, tareas } = await montar("/tareas/nueva");
    await envoltura.get("form").trigger("submit");
    await flushPromises();
    expect(tareas.crear).not.toHaveBeenCalled();
    expect(envoltura.get("#tarea-titulo-error").text()).toBe("Escribe un título para la tarea.");
    expect(envoltura.get("#tarea-titulo").attributes("aria-invalid")).toBe("true");
  });

  it("crea la tarea con la fecha local convertida a ISO y el proyecto elegido", async () => {
    const { envoltura, tareas, router } = await montar("/tareas/nueva");
    await envoltura.get("#tarea-titulo").setValue("  Entregar informe  ");
    await envoltura.get("#tarea-descripcion").setValue("Con anexos");
    await envoltura.get('input[name="prioridad"][value="HIGH"]').setValue(true);
    await envoltura.get("#tarea-vence").setValue("2026-12-17T23:30");
    await envoltura.get("#tarea-proyecto").setValue("3");
    await envoltura.get("form").trigger("submit");
    await flushPromises();

    expect(tareas.crear).toHaveBeenCalledWith({
      title: "Entregar informe",
      description: "Con anexos",
      priority: "HIGH",
      dueAt: new Date(2026, 11, 17, 23, 30).toISOString(),
      projectId: "3",
    });
    // Entró directo al formulario: vuelve a la lista reemplazando la ruta.
    expect(router.currentRoute.value.path).toBe("/tareas");
  });

  it("al editar carga los valores y guarda con actualizar(id)", async () => {
    const tareas = tareasFalsas([
      tareaDePrueba({
        title: "Viejo",
        dueAt: new Date(2026, 11, 20, 9, 0).toISOString(),
        project: { id: "3", name: "Personal OS" },
      }),
    ]);
    const { envoltura } = await montar("/tareas/7/editar", tareas);
    expect((envoltura.get("#tarea-titulo").element as HTMLInputElement).value).toBe("Viejo");
    expect((envoltura.get("#tarea-vence").element as HTMLInputElement).value).toBe(
      "2026-12-20T09:00",
    );
    expect((envoltura.get("#tarea-proyecto").element as HTMLSelectElement).value).toBe("3");

    await envoltura.get("#tarea-titulo").setValue("Nuevo");
    await envoltura.get("form").trigger("submit");
    await flushPromises();
    expect(tareas.actualizar).toHaveBeenCalledWith(
      "7",
      expect.objectContaining({ title: "Nuevo", projectId: "3" }),
    );
  });

  it("si guardar falla sin conexión lo dice y deja el formulario", async () => {
    const tareas = tareasFalsas();
    vi.mocked(tareas.crear).mockRejectedValueOnce({ status: 0, code: "SIN_CONEXION" });
    const { envoltura, router } = await montar("/tareas/nueva", tareas);
    await envoltura.get("#tarea-titulo").setValue("Algo");
    await envoltura.get("form").trigger("submit");
    await flushPromises();
    expect(envoltura.get('[role="alert"]').text()).toContain("Sin conexión");
    expect(router.currentRoute.value.path).toBe("/tareas/nueva");
  });
});
