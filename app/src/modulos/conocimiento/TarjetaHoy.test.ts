import { flushPromises, type VueWrapper } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";

import { errorApi, lista, montar, nota, puertoFalso } from "./prueba-utiles";
import TarjetaHoy from "./TarjetaHoy.vue";

let actual: VueWrapper | null = null;
afterEach(() => {
  actual?.unmount();
  actual = null;
});

async function abrir(puerto = puertoFalso()) {
  const { envoltura } = await montar(TarjetaHoy, "/conocimiento", puerto);
  actual = envoltura as VueWrapper;
  await flushPromises();
  return envoltura;
}

describe("TarjetaHoy de Conocimiento", () => {
  it("muestra la última nota editada con enlace a su detalle", async () => {
    const puerto = puertoFalso();
    vi.mocked(puerto.listar).mockResolvedValue(lista([nota({ id: "3", title: "Pooler" })]));
    const envoltura = await abrir(puerto);

    expect(puerto.listar).toHaveBeenCalledWith({ page: 1, pageSize: 1 });
    expect(envoltura.text()).toContain("Última nota");
    expect(envoltura.text()).toContain("hace un momento");
    expect(envoltura.get('a[href="/conocimiento/3"]').text()).toContain("Pooler");
  });

  it("sin notas invita a escribir una", async () => {
    const envoltura = await abrir();
    expect(envoltura.text()).toContain("Todavía no tienes notas.");
    expect(envoltura.find('a[href="/conocimiento/nueva"]').exists()).toBe(true);
  });

  it("si falla lo avisa y permite reintentar", async () => {
    const puerto = puertoFalso();
    vi.mocked(puerto.listar).mockRejectedValueOnce(errorApi(500, "INTERNAL"));
    const envoltura = await abrir(puerto);

    expect(envoltura.get('[role="alert"]').text()).toContain("No se pudo cargar tu última nota.");
    await envoltura.get("button").trigger("click");
    await flushPromises();
    expect(puerto.listar).toHaveBeenCalledTimes(2);
  });
});
