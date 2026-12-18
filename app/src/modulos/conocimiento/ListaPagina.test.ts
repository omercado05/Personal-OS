import { IonSearchbar, IonSelect } from "@ionic/vue";
import { flushPromises, type VueWrapper } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";

import ListaPagina from "./ListaPagina.vue";
import { errorApi, lista, montar, nota, puertoFalso } from "./prueba-utiles";

let actual: VueWrapper | null = null;
afterEach(() => {
  actual?.unmount();
  actual = null;
  vi.useRealTimers();
});

async function abrir(puerto = puertoFalso()) {
  const { envoltura, router } = await montar(ListaPagina, "/conocimiento", puerto);
  actual = envoltura as VueWrapper;
  await flushPromises();
  return { envoltura, router, puerto };
}

function botonCon(envoltura: VueWrapper, texto: string) {
  const boton = envoltura.findAll("button").find((b) => b.text() === texto);
  if (!boton) throw new Error(`No hay un botón «${texto}»`);
  return boton;
}

describe("ListaPagina", () => {
  it("lista las notas agrupadas por recencia, con su conteo y enlace al detalle", async () => {
    const puerto = puertoFalso();
    const hace40Dias = new Date(Date.now() - 40 * 86_400_000).toISOString();
    vi.mocked(puerto.listar).mockResolvedValue(
      lista([
        nota({ id: "1", title: "Pooler de Supabase" }),
        nota({ id: "2", title: "Receta V60", category: "Coffee", updatedAt: hace40Dias }),
      ]),
    );
    const { envoltura } = await abrir(puerto);

    expect(puerto.listar).toHaveBeenCalledWith(expect.objectContaining({ page: 1, pageSize: 20 }));
    expect(envoltura.text()).toContain("2 notas");
    expect(envoltura.findAll("h2").map((h) => h.text())).toEqual(["Hoy", "Antes"]);
    expect(envoltura.text()).toContain("Café");
    const enlace = envoltura.findAll("a").find((a) => a.text().includes("Receta V60"));
    expect(enlace?.attributes("href")).toBe("/conocimiento/2");
  });

  it("busca por texto tras 300 ms sin escribir, no en cada tecla", async () => {
    const { envoltura, puerto } = await abrir();
    vi.useFakeTimers();
    const buscador = envoltura.getComponent(IonSearchbar);

    buscador.vm.$emit("update:modelValue", "poo");
    await vi.advanceTimersByTimeAsync(200);
    buscador.vm.$emit("update:modelValue", "pooler ");
    await vi.advanceTimersByTimeAsync(299);
    expect(puerto.listar).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(1);
    expect(puerto.listar).toHaveBeenCalledTimes(2);
    expect(puerto.listar).toHaveBeenLastCalledWith(expect.objectContaining({ q: "pooler" }));
  });

  it("los chips filtran por categoría y al tocar de nuevo el activo se quita el filtro", async () => {
    const { envoltura, puerto } = await abrir();

    await botonCon(envoltura as VueWrapper, "Linux").trigger("click");
    await flushPromises();
    expect(puerto.listar).toHaveBeenLastCalledWith(
      expect.objectContaining({ category: "Linux", page: 1 }),
    );
    expect(botonCon(envoltura as VueWrapper, "Linux").attributes("aria-pressed")).toBe("true");

    await botonCon(envoltura as VueWrapper, "Linux").trigger("click");
    await flushPromises();
    expect(puerto.listar).toHaveBeenLastCalledWith(
      expect.objectContaining({ category: undefined }),
    );
  });

  it("el selector de etiquetas aparece si hay etiquetas y filtra por la elegida", async () => {
    const puerto = puertoFalso();
    vi.mocked(puerto.etiquetas).mockResolvedValue([{ id: "t1", name: "docker" }]);
    const { envoltura } = await abrir(puerto);

    const selector = envoltura.getComponent(IonSelect);
    expect(selector.text()).toContain("#docker");
    selector.vm.$emit("update:modelValue", "docker");
    await flushPromises();
    expect(puerto.listar).toHaveBeenLastCalledWith(expect.objectContaining({ tag: "docker" }));
  });

  it("sin notas invita a crear la primera; con filtros ofrece limpiarlos", async () => {
    const { envoltura, puerto } = await abrir();
    expect(envoltura.text()).toContain("Todavía no tienes notas.");
    expect(envoltura.find('a[href="/conocimiento/nueva"]').exists()).toBe(true);

    await botonCon(envoltura as VueWrapper, "Redes").trigger("click");
    await flushPromises();
    expect(envoltura.text()).toContain("No hay resultados.");

    await botonCon(envoltura as VueWrapper, "Limpiar filtros").trigger("click");
    await flushPromises();
    expect(puerto.listar).toHaveBeenLastCalledWith(
      expect.objectContaining({ category: undefined, q: undefined, tag: undefined }),
    );
    expect(envoltura.text()).toContain("Todavía no tienes notas.");
  });

  it("si falla muestra el error y «Reintentar» vuelve a pedir la lista", async () => {
    const puerto = puertoFalso();
    vi.mocked(puerto.listar).mockRejectedValueOnce(errorApi(500, "INTERNAL"));
    const { envoltura } = await abrir(puerto);

    expect(envoltura.get('[role="alert"]').text()).toContain("No se pudieron cargar las notas.");
    await botonCon(envoltura as VueWrapper, "Reintentar").trigger("click");
    await flushPromises();
    expect(puerto.listar).toHaveBeenCalledTimes(2);
    expect(envoltura.find('[role="alert"]').exists()).toBe(false);
  });

  it("sin conexión lo dice con claridad", async () => {
    const puerto = puertoFalso();
    vi.mocked(puerto.listar).mockRejectedValueOnce(errorApi(0, "SIN_CONEXION"));
    const { envoltura } = await abrir(puerto);
    expect(envoltura.get('[role="alert"]').text()).toContain("No hay conexión.");
  });

  it("«Cargar más» pide la página siguiente y la suma a la lista", async () => {
    const puerto = puertoFalso();
    vi.mocked(puerto.listar)
      .mockResolvedValueOnce(lista([nota({ id: "1", title: "Primera" })], 1, 2))
      .mockResolvedValueOnce(lista([nota({ id: "2", title: "Segunda" })], 2, 2));
    const { envoltura } = await abrir(puerto);

    await botonCon(envoltura as VueWrapper, "Cargar más").trigger("click");
    await flushPromises();
    expect(puerto.listar).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 }));
    expect(envoltura.text()).toContain("Primera");
    expect(envoltura.text()).toContain("Segunda");
    expect(envoltura.findAll("button").some((b) => b.text() === "Cargar más")).toBe(false);
  });

  it("descarta la respuesta de un filtro viejo que llega tarde", async () => {
    const puerto = puertoFalso();
    let resolverVieja: (v: ReturnType<typeof lista>) => void = () => {};
    vi.mocked(puerto.listar)
      .mockResolvedValueOnce(lista([]))
      .mockReturnValueOnce(new Promise((r) => (resolverVieja = r)))
      .mockResolvedValueOnce(lista([nota({ id: "9", title: "De Linux" })]));
    const { envoltura } = await abrir(puerto);

    await botonCon(envoltura as VueWrapper, "Redes").trigger("click");
    await botonCon(envoltura as VueWrapper, "Linux").trigger("click");
    await flushPromises();
    resolverVieja(lista([nota({ id: "8", title: "De Redes" })]));
    await flushPromises();

    expect(envoltura.text()).toContain("De Linux");
    expect(envoltura.text()).not.toContain("De Redes");
  });
});
