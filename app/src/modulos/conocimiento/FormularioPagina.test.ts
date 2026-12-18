import { IonInput, IonTextarea } from "@ionic/vue";
import { flushPromises, type VueWrapper } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";

import FormularioPagina from "./FormularioPagina.vue";
import { errorApi, montar, nota, puertoFalso } from "./prueba-utiles";

let actual: VueWrapper | null = null;
afterEach(() => {
  actual?.unmount();
  actual = null;
});

async function abrir(ruta: string, puerto = puertoFalso()) {
  const { envoltura, router } = await montar(FormularioPagina, ruta, puerto);
  actual = envoltura as VueWrapper;
  await flushPromises();
  return { envoltura: envoltura as VueWrapper, router, puerto };
}

/** Campos de Ionic por su etiqueta; `props()` sin argumento evita perder el tipo en la unión. */
function campo(envoltura: VueWrapper, etiqueta: string) {
  const encontrado = [
    ...envoltura.findAllComponents(IonInput),
    ...envoltura.findAllComponents(IonTextarea),
  ].find((c) => (c.props() as { label?: string }).label === etiqueta);
  if (!encontrado) throw new Error(`No hay un campo «${etiqueta}»`);
  return {
    escribir: (valor: string) => encontrado.vm.$emit("update:modelValue", valor),
    prop: (nombre: "modelValue" | "errorText") =>
      (encontrado.props() as Record<string, unknown>)[nombre],
  };
}

describe("FormularioPagina", () => {
  it("sin título no envía y marca el campo", async () => {
    const { envoltura, puerto } = await abrir("/conocimiento/nueva");
    expect(envoltura.get("h1").text()).toBe("Nueva nota");

    await envoltura.get("form").trigger("submit");
    await flushPromises();

    expect(puerto.crear).not.toHaveBeenCalled();
    expect(campo(envoltura, "Título").prop("errorText")).toBe("El título es obligatorio.");
  });

  it("crea la nota con las etiquetas parseadas y abre su detalle", async () => {
    const { envoltura, router, puerto } = await abrir("/conocimiento/nueva");

    campo(envoltura, "Título").escribir("  Receta V60 ");
    campo(envoltura, "Contenido").escribir("15 g\n250 ml");
    campo(envoltura, "Etiquetas").escribir("Café, v60, café");
    await envoltura.get("form").trigger("submit");
    await flushPromises();

    expect(puerto.crear).toHaveBeenCalledWith({
      title: "Receta V60",
      category: "Other",
      content: "15 g\n250 ml",
      tags: ["café", "v60"],
    });
    // La pantalla destino se carga diferida: la navegación termina un poco después.
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe("/conocimiento/nueva-1"));
  });

  it("al editar carga la nota, la actualiza y vuelve al detalle", async () => {
    const puerto = puertoFalso();
    vi.mocked(puerto.obtener).mockResolvedValue(
      nota({ id: "5", title: "Permisos", category: "Linux", tags: ["ubuntu", "chmod"] }),
    );
    const { envoltura, router } = await abrir("/conocimiento/5/editar", puerto);

    expect(envoltura.get("h1").text()).toBe("Editar nota");
    expect(campo(envoltura, "Título").prop("modelValue")).toBe("Permisos");
    expect(campo(envoltura, "Etiquetas").prop("modelValue")).toBe("ubuntu, chmod");

    campo(envoltura, "Título").escribir("Permisos y grupos");
    await envoltura.get("form").trigger("submit");
    await flushPromises();

    expect(puerto.actualizar).toHaveBeenCalledWith(
      "5",
      expect.objectContaining({ title: "Permisos y grupos", category: "Linux" }),
    );
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe("/conocimiento/5"));
  });

  it("si guardar falla se queda en el formulario con el mensaje de la API", async () => {
    const puerto = puertoFalso();
    vi.mocked(puerto.crear).mockRejectedValue(errorApi(400, "VALIDATION_ERROR", "Demasiados tags"));
    const { envoltura, router } = await abrir("/conocimiento/nueva", puerto);

    campo(envoltura, "Título").escribir("Algo");
    await envoltura.get("form").trigger("submit");
    await flushPromises();

    expect(envoltura.get('[role="alert"]').text()).toBe("Demasiados tags");
    expect(router.currentRoute.value.path).toBe("/conocimiento/nueva");
  });
});
